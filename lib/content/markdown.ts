import { type OxContentOptions, transformYouTube } from '@ox-content/vite-plugin'
import { renderMarkdown } from '@ox-content/vite-plugin/markdown'
import rehypeShiki, { type RehypeShikiOptions } from '@shikijs/rehype'
import type { Html, Parent, Root } from 'mdast'
import rehypeStringify from 'rehype-stringify'
import remarkGemoji from 'remark-gemoji'
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import { unified } from 'unified'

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

// 次の行を、ビルド時に Ox Content でカードやプレーヤーにする。YouTube 以外は、内容を取得してカードにする
// - <XPost url="https://x.com/<user>/status/<id>" />: X のポスト。画像は public/ox-content/twitter/ に保存する
// - <OgCard url="https://example.com/" />: 他のサイトのリンク。OGP のタイトルや画像を出す
// - <GitHub repo="<owner>/<name>" />: GitHub のリポジトリ
// - <YouTube url="https://youtu.be/<id>" />: YouTube の動画。renderMarkdown は変換しないので、transformYouTube に通す
const oxContent: OxContentOptions = {
  embeds: { twitter: { fetch: true, lang: 'ja', timeZone: 'Asia/Tokyo', appearance: 'full' } },
}
const EMBED = /^<(?:XPost|Tweet|OgCard|GitHub|YouTube)\b/

// 記事に書いた HTML は捨てる。Ox Content が出した埋め込みだけを、そのまま出力する
const oxHtml = new WeakSet<Html>()

const parser = unified().use(remarkParse).use(remarkGfm).use(remarkGemoji)
const toHtml = unified()
  .use(remarkRehype, {
    handlers: { html: (_state, node: Html) => (oxHtml.has(node) ? { type: 'raw', value: node.value } : undefined) },
  })
  .use(rehypeShiki, { theme: 'github-dark', transformers: [codeFrame] })
  .use(rehypeStringify, { allowDangerousHtml: true })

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

// 外部のサイトへのリンクは、読んでいるページを残したまま別タブで開く。サイト内のリンクと #見出し は同じタブで開く
function openExternalLinksInNewTab(parent: Parent) {
  for (const node of parent.children) {
    if ('children' in node) openExternalLinksInNewTab(node)
    if (node.type !== 'link' || !/^https?:\/\//.test(node.url)) continue
    node.data = {
      ...node.data,
      hProperties: { ...node.data?.hProperties, target: '_blank', rel: ['noopener', 'noreferrer'] },
    }
  }
}

// Markdown を、HTML にする前の木にする。見出しの id などは、呼び出し側でこの木に足す
export async function parseMarkdown(content: string): Promise<Root> {
  const tree = (await parser.run(parser.parse(content))) as Root
  applyImageWidths(tree)
  openExternalLinksInNewTab(tree)
  return tree
}

// 埋め込みの行をカードやプレーヤーに置き換えてから、HTML にする。file は Ox Content が取得結果の保存先を決めるのに使う
export async function renderHtml(tree: Root, file: string): Promise<string> {
  for (const node of tree.children) {
    if (node.type !== 'html' || !EMBED.test(node.value)) continue
    const { html } = await renderMarkdown(node.value, file, oxContent)
    node.value = `<div class="embed">${await transformYouTube(html)}</div>`
    oxHtml.add(node)
  }
  return toHtml.stringify(await toHtml.run(tree))
}
