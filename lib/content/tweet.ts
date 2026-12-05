// X のポストを、ビルド時に取得した情報で静的なカードにする。
// 取得の手順 (syndication API と token の作り方) は Ox Content (MIT, https://github.com/ubugeeei-prod/ox-content) を参考にした
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Element, ElementContent } from 'hast'
import type { Post } from './post.ts'

const STATUS_URL = /^https:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/(?:\w+|i\/web)\/status\/(\d+)/

export function tweetIdOf(url: string): string | null {
  return url.match(STATUS_URL)?.[1] ?? null
}

type Entity = { indices: [number, number] }
type TweetData = {
  id_str: string
  created_at: string
  text: string
  display_text_range?: [number, number]
  favorite_count?: number
  conversation_count?: number
  user: { name: string; screen_name: string; profile_image_url_https?: string }
  entities?: {
    urls?: (Entity & { expanded_url: string; display_url: string })[]
    user_mentions?: (Entity & { screen_name: string })[]
    hashtags?: (Entity & { text: string })[]
  }
  mediaDetails?: { type: string; media_url_https: string; ext_alt_text?: string }[]
}

export type EmbeddedTweet = { html: Element; assets: Post['assets'] }

// 取得できないとき (削除、非公開、API の変更、通信の失敗) は null を返し、呼び出し側はリンクのまま残す。
// 記事のビルドは止めない
export async function embedTweet(id: string, cacheDir: string): Promise<EmbeddedTweet | null> {
  const data = await fetchTweet(id, cacheDir)
  if (!data) return null
  const assets: Post['assets'] = []
  const download = async (url: string, name: string) => {
    const source = join(cacheDir, name)
    if (!(await exists(source))) {
      const res = await fetch(url).catch(() => null)
      if (!res?.ok) return null
      await writeFile(source, new Uint8Array(await res.arrayBuffer()))
    }
    assets.push({ path: `tweets/${name}`, source })
    return `./tweets/${name}`
  }

  const avatarUrl = data.user.profile_image_url_https?.replace(/_normal(?=\.\w+$)/, '_bigger')
  const avatar = avatarUrl ? await download(avatarUrl, `${id}-avatar.jpg`) : null
  const photos: { src: string; alt: string }[] = []
  for (const [i, m] of (data.mediaDetails ?? []).entries()) {
    // 動画と GIF は再生できないので、サムネイルを画像として出す
    const src = await download(`${m.media_url_https}?name=medium`, `${id}-media-${i + 1}.jpg`)
    if (src) photos.push({ src, alt: m.ext_alt_text ?? '' })
  }
  return { html: renderCard(data, avatar, photos), assets }
}

async function fetchTweet(id: string, cacheDir: string): Promise<TweetData | null> {
  await mkdir(cacheDir, { recursive: true })
  const cache = join(cacheDir, `${id}.json`)
  if (await exists(cache)) return JSON.parse(await readFile(cache, 'utf8'))

  const url = new URL('https://cdn.syndication.twimg.com/tweet-result')
  url.searchParams.set('id', id)
  url.searchParams.set('lang', 'ja')
  url.searchParams.set('token', ((Number(id) / 1e15) * Math.PI).toString(36).replaceAll(/(0+|\.)/g, ''))
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) }).catch(() => null)
  if (!res?.ok) return null
  const data = await res.json().catch(() => null)
  if (typeof data?.text !== 'string' || typeof data?.user?.screen_name !== 'string') return null
  // 失敗した結果はキャッシュしない。次のビルドで取り直せるようにする
  await writeFile(cache, JSON.stringify(data))
  return data
}

const exists = (path: string) =>
  readFile(path).then(
    () => true,
    () => false,
  )

const el = (tagName: string, properties: Element['properties'], children: ElementContent[] = []): Element => ({
  type: 'element',
  tagName,
  properties,
  children,
})
const text = (value: string): ElementContent => ({ type: 'text', value })
const link = (href: string, children: ElementContent[], className?: string) =>
  el('a', { href, className: className ? [className] : undefined }, children)

function renderCard(data: TweetData, avatar: string | null, photos: { src: string; alt: string }[]): Element {
  const handle = data.user.screen_name
  const permalink = `https://x.com/${handle}/status/${data.id_str}`
  const profile = `https://x.com/${handle}`
  const time = new Date(data.created_at).toLocaleString('sv-SE', { timeZone: 'Asia/Tokyo' }).slice(0, 16)
  const meta: ElementContent[] = [link(permalink, [el('time', { dateTime: data.created_at }, [text(time)])])]
  if (data.favorite_count !== undefined) meta.push(text(` · いいね ${formatCount(data.favorite_count)}`))
  if (data.conversation_count !== undefined) meta.push(text(` · 返信 ${formatCount(data.conversation_count)}`))

  return el('figure', { className: ['tweet'] }, [
    el('div', { className: ['tweet-head'] }, [
      ...(avatar ? [el('img', { src: avatar, alt: '', width: 48, height: 48, loading: 'lazy' })] : []),
      el('div', { className: ['tweet-author'] }, [
        link(profile, [text(data.user.name)], 'tweet-name'),
        link(profile, [text(`@${handle}`)], 'tweet-handle'),
      ]),
    ]),
    el('p', { className: ['tweet-text'] }, renderText(data)),
    ...(photos.length > 0
      ? [
          el(
            'div',
            { className: ['tweet-media'] },
            photos.map((p) => link(permalink, [el('img', { src: p.src, alt: p.alt, loading: 'lazy' })])),
          ),
        ]
      : []),
    el('figcaption', { className: ['tweet-meta'] }, meta),
  ])
}

// indices は文字 (コードポイント) 単位なので、絵文字があってもずれないよう Array.from で分ける
function renderText(data: TweetData): ElementContent[] {
  const chars = Array.from(data.text)
  const [start, end] = data.display_text_range ?? [0, chars.length]
  const links = [
    ...(data.entities?.urls ?? []).map((e) => ({ ...e, href: e.expanded_url, label: e.display_url })),
    ...(data.entities?.user_mentions ?? []).map((e) => ({
      ...e,
      href: `https://x.com/${e.screen_name}`,
      label: `@${e.screen_name}`,
    })),
    ...(data.entities?.hashtags ?? []).map((e) => ({
      ...e,
      href: `https://x.com/hashtag/${encodeURIComponent(e.text)}`,
      label: `#${e.text}`,
    })),
  ]
    .filter((e) => e.indices[0] >= start && e.indices[1] <= end && /^https?:\/\//.test(e.href))
    .sort((a, b) => a.indices[0] - b.indices[0])

  const out: ElementContent[] = []
  let cursor = start
  for (const e of links) {
    if (e.indices[0] < cursor) continue
    out.push(text(decode(chars.slice(cursor, e.indices[0]).join(''))))
    out.push(link(e.href, [text(e.label)]))
    cursor = e.indices[1]
  }
  out.push(text(decode(chars.slice(cursor, end).join(''))))
  return out
}

// API の本文は &amp; などがエスケープされたまま返る
const decode = (s: string) => s.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&')

function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return String(n)
}
