import { readdir, readFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import type { OxContentOptions } from '@ox-content/vite-plugin'
import { renderMarkdown } from '@ox-content/vite-plugin/markdown'
import rehypeShiki, { type RehypeShikiOptions } from '@shikijs/rehype'
import GithubSlugger from 'github-slugger'
import matter from 'gray-matter'
import type { Html, Parent, Root } from 'mdast'
import { toString } from 'mdast-util-to-string'
import rehypeStringify from 'rehype-stringify'
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import { unified } from 'unified'
import type { Post } from './post.ts'

export type LoadOptions = {
  dir: string
  now?: Date
  // ローカルのプレビュー用。下書きと予約公開の記事も含める
  includeUnpublished?: boolean
}

type ShikiTransformer = NonNullable<RehypeShikiOptions['transformers']>[number]

// ```ts title="foo.ts" のように書くと、コードブロックの上にファイル名と言語を出す
const codeFrame: ShikiTransformer = {
  root(root) {
    const title = this.options.meta?.__raw?.match(/title="([^"]+)"/)?.[1] ?? ''
    const span = (text: string) => ({
      type: 'element' as const,
      tagName: 'span',
      properties: {},
      children: [{ type: 'text' as const, value: text }],
    })
    const caption = {
      type: 'element' as const,
      tagName: 'figcaption',
      properties: {},
      children: [span(title), span(this.options.lang)],
    }
    return {
      type: 'root',
      children: [
        {
          type: 'element',
          tagName: 'figure',
          properties: { class: 'code' },
          children: [caption, ...root.children.filter((n) => n.type === 'element')],
        },
      ],
    }
  },
}

// 次の行を、ビルド時に内容を取得して Ox Content でカードにする
// - <XPost url="https://x.com/<user>/status/<id>" />: X のポスト。画像は public/ox-content/twitter/ に保存する
// - <OgCard url="https://example.com/" />: 他のサイトのリンク。OGP のタイトルや画像を出す
// - <GitHub repo="<owner>/<name>" />: GitHub のリポジトリ
const oxContent: OxContentOptions = {
  embeds: { twitter: { fetch: true, lang: 'ja', timeZone: 'Asia/Tokyo', appearance: 'full' } },
}
const EMBED = /^<(?:XPost|Tweet|OgCard|GitHub)\b/

// 記事に書いた HTML は捨てる。Ox Content が出したカードだけを、そのまま出力する
const oxHtml = new WeakSet<Html>()

const parser = unified().use(remarkParse).use(remarkGfm)
const toHtml = unified()
  .use(remarkRehype, {
    handlers: { html: (_state, node: Html) => (oxHtml.has(node) ? { type: 'raw', value: node.value } : undefined) },
  })
  .use(rehypeShiki, { theme: 'github-dark', transformers: [codeFrame] })
  .use(rehypeStringify, { allowDangerousHtml: true })

type Source = { slug: string; file: string; assets: Post['assets'] }

// ![猫](./cat.jpg){width=400} のように画像の直後に書いた {width=<px>} を、その画像の表示幅にする
const IMAGE_WIDTH = /^\{width=(\d+)\}/
function applyImageWidths(parent: Parent) {
  parent.children.forEach((node, i) => {
    if ('children' in node) applyImageWidths(node)
    const next = parent.children[i + 1]
    if (node.type !== 'image' || next?.type !== 'text') return
    const match = next.value.match(IMAGE_WIDTH)
    if (!match) return
    node.data = { ...node.data, hProperties: { ...node.data?.hProperties, width: Number(match[1]) } }
    next.value = next.value.slice(match[0].length)
  })
}

// /blog/page/2/ や /blog/tags/<tag>/ と URL がぶつかるので、この名前で始まる slug は使えない
const RESERVED = ['page', 'tags']

// 記事は、直下に .md を 1 つだけ置いたディレクトリ。slug は CONTENT_DIR からのパス (例: 2026/trip)
// 直下に .md がないディレクトリは整理用として中を探す。CONTENT_DIR の直下の .md は記事にしない
async function findSources(root: string): Promise<Source[]> {
  const sources: Source[] = []
  const walk = async (dir: string) => {
    const entries = (await readdir(dir, { withFileTypes: true })).filter((e) => !e.name.startsWith('.'))
    if (dir !== root && entries.some((e) => e.isFile() && e.name.endsWith('.md'))) {
      sources.push(await readBundle(root, dir))
      return
    }
    // .md を置き忘れたディレクトリの画像などを、黙って捨てないようにする
    const stray = entries.find((e) => e.isFile() && !(dir === root && e.name.endsWith('.md')))
    if (stray) throw new Error(`${dir}: 記事の .md がないディレクトリに ${stray.name} がある`)
    for (const e of entries) if (e.isDirectory()) await walk(join(dir, e.name))
  }
  await walk(root)
  return sources
}

async function readBundle(root: string, dir: string): Promise<Source> {
  const slug = relative(root, dir).split(sep).join('/')
  if (RESERVED.includes(slug.split('/')[0])) throw new Error(`${dir}: ${RESERVED.join(' / ')} で始まる slug は使えない`)
  const files = (await readdir(dir, { recursive: true, withFileTypes: true }))
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => join(e.parentPath, e.name))
  const mds = files.filter((f) => f.endsWith('.md'))
  // 中に別の .md があると、整理用のつもりのディレクトリが記事として扱われ、下の記事が画像などとして公開されてしまう
  if (mds.length !== 1)
    throw new Error(`${dir}: 記事のディレクトリには .md を 1 つだけ置いてください (${mds.length} 個ある)`)
  return {
    slug,
    file: mds[0],
    assets: files.filter((f) => f !== mds[0]).map((f) => ({ path: relative(dir, f).split(sep).join('/'), source: f })),
  }
}

async function parsePost({ slug, file, assets }: Source, now: Date): Promise<Post> {
  const { data, content } = matter(await readFile(file, 'utf8'))
  if (typeof data.title !== 'string') throw new Error(`${file}: title がない`)
  const publishedAt = new Date(data.published_at)
  if (Number.isNaN(publishedAt.getTime())) throw new Error(`${file}: published_at が日時でない`)

  const tree = (await parser.run(parser.parse(content))) as Root
  applyImageWidths(tree)
  const slugger = new GithubSlugger()
  const toc: Post['toc'] = []
  for (const node of tree.children) {
    if (node.type !== 'heading') continue
    const text = toString(node)
    const id = slugger.slug(text)
    node.data = { ...node.data, hProperties: { id } }
    // 見出しの中にリンクがあると <a> が入れ子になり HTML として不正になるので、その見出しは包まない
    if (!node.children.some((c) => c.type === 'link')) {
      node.children = [{ type: 'link', url: `#${id}`, children: node.children }]
    }
    toc.push({ id, text, depth: node.depth })
  }

  // カードの HTML を本文の文字数に数えないよう、置き換える前に数える
  const readMinutes = Math.max(1, Math.ceil(toString(tree).length / 500))
  for (const node of tree.children) {
    if (node.type !== 'html' || !EMBED.test(node.value)) continue
    node.value = `<div class="embed">${(await renderMarkdown(node.value, file, oxContent)).html}</div>`
    oxHtml.add(node)
  }

  const firstParagraph = tree.children.find((n) => n.type === 'paragraph')
  return {
    slug,
    title: data.title,
    publishedAt: publishedAt.toISOString(),
    draft: data.draft === true,
    scheduled: publishedAt > now,
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    readMinutes,
    excerpt: firstParagraph ? toString(firstParagraph).slice(0, 120) : '',
    toc,
    html: toHtml.stringify(await toHtml.run(tree)),
    assets,
  }
}

export async function loadPosts({ dir, now = new Date(), includeUnpublished = false }: LoadOptions): Promise<Post[]> {
  const posts = await Promise.all((await findSources(dir)).map((s) => parsePost(s, now)))
  return posts
    .filter((p) => includeUnpublished || (!p.draft && !p.scheduled))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
}
