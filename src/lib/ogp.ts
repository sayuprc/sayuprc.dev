import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import satori from 'satori'
import sharp from 'sharp'
import { formatDate, type Post } from '../../lib/content/post.ts'
import { AUTHOR, SITE_NAME } from './site.ts'

export const OGP_SIZE = { width: 1200, height: 630 }

const require = createRequire(import.meta.url)
const font = (pkg: string, file: string) => readFile(require.resolve(`${pkg}/files/${file}`))

// 全記事で使い回すので、フォントとアイコンは 1 度だけ読む
const assets = (async () => {
  const [jp, mono400, mono500, avatar] = await Promise.all([
    // satori は同じ名前のフォントを 1 つしか使わないので、英数字も含む japanese のファイルだけを渡す
    font('@fontsource/noto-sans-jp', 'noto-sans-jp-japanese-700-normal.woff'),
    font('@fontsource/ibm-plex-mono', 'ibm-plex-mono-latin-400-normal.woff'),
    font('@fontsource/ibm-plex-mono', 'ibm-plex-mono-latin-500-normal.woff'),
    // ビルド時はバンドルされた場所から実行されるので、import.meta.url ではなくプロジェクトのルートから辿る
    readFile(join(process.cwd(), 'public/apple-touch-icon.png')),
  ])
  return {
    fonts: [
      { name: 'Noto Sans JP', data: jp, weight: 700 as const },
      { name: 'IBM Plex Mono', data: mono400, weight: 400 as const },
      { name: 'IBM Plex Mono', data: mono500, weight: 500 as const },
    ],
    avatar: `data:image/png;base64,${avatar.toString('base64')}`,
  }
})()

type Node = { type: string; props: Record<string, unknown> }
const h = (type: string, style: Record<string, unknown>, ...children: (Node | string)[]): Node => ({
  type,
  props: { style, children },
})

const ACCENT = '#79C0FF'
const MUTED = '#8B949E'
const MONO = 'IBM Plex Mono'
const PADDING = 48

export async function renderOgp(post: Post): Promise<Buffer> {
  const { fonts, avatar } = await assets
  const tree = h(
    'div',
    // satori は width / height を padding の内側の大きさとして扱うので、padding の分を引く
    {
      display: 'flex',
      width: OGP_SIZE.width - PADDING * 2,
      height: OGP_SIZE.height - PADDING * 2,
      padding: PADDING,
      boxSizing: 'content-box',
      background: '#0B0D10',
      color: '#E6E8EB',
    },
    h(
      'div',
      {
        display: 'flex',
        flexDirection: 'column',
        // 長いタイトルで窓が右にはみ出さないよう、幅を固定する
        width: '100%',
        overflow: 'hidden',
        background: '#0E1116',
        border: '1px solid #2D333B',
        borderRadius: 16,
      },
      h(
        'div',
        {
          display: 'flex',
          justifyContent: 'space-between',
          padding: '16px 28px',
          fontFamily: MONO,
          fontSize: 18,
          color: MUTED,
          background: '#11151A',
          borderBottom: '1px solid #1F242C',
        },
        h('span', {}, `~/${SITE_NAME}/blog`),
        h('span', {}, formatDate(post.publishedAt)),
      ),
      h(
        'div',
        { display: 'flex', flexDirection: 'column', flexGrow: 1, gap: 28, padding: '44px 56px' },
        h(
          'div',
          { display: 'flex', fontFamily: MONO, fontSize: 24, color: MUTED },
          h('span', { color: ACCENT, marginRight: 14 }, '$'),
          `cat ./${post.slug}.md`,
        ),
        // 長いタイトルは 3 行で切る。下のアイコンやタグに重ならないようにする
        h(
          'div',
          {
            display: 'block',
            flexGrow: 1,
            fontFamily: 'Noto Sans JP',
            fontSize: 56,
            lineHeight: 1.4,
            letterSpacing: '-0.01em',
            lineClamp: 3,
          },
          post.title,
        ),
        h(
          'div',
          { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24 },
          h(
            'div',
            { display: 'flex', alignItems: 'center', gap: 16 },
            { type: 'img', props: { src: avatar, width: 48, height: 48, style: { borderRadius: 999 } } },
            h('span', { fontFamily: MONO, fontSize: 24, fontWeight: 500 }, AUTHOR),
          ),
          h('span', { fontFamily: MONO, fontSize: 20, color: ACCENT }, post.tags.map((t) => `#${t}`).join(' ')),
        ),
      ),
    ),
  )
  // satori の型は React の要素を前提にしているので、同じ形のオブジェクトを渡す
  const svg = await satori(tree as unknown as Parameters<typeof satori>[0], { ...OGP_SIZE, fonts })
  return sharp(Buffer.from(svg)).png().toBuffer()
}
