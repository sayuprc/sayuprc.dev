import { readdir, readFile } from 'node:fs/promises'
import { basename, join, relative } from 'node:path'
import rehypeShiki, { type RehypeShikiOptions } from '@shikijs/rehype'
import GithubSlugger from 'github-slugger'
import matter from 'gray-matter'
import type { Root } from 'mdast'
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

const parser = unified().use(remarkParse).use(remarkGfm)
const toHtml = unified()
  .use(remarkRehype)
  .use(rehypeShiki, { theme: 'github-dark', transformers: [codeFrame] })
  .use(rehypeStringify)

type Source = { slug: string; file: string; assets: Post['assets'] }

// 記事は posts/<slug>.md か、画像などと一緒にまとめた posts/<slug>/<任意の名前>.md に置く
async function findSources(dir: string): Promise<Source[]> {
  const sources: Source[] = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue
    const path = join(dir, entry.name)
    if (entry.isFile() && entry.name.endsWith('.md')) {
      sources.push({ slug: basename(entry.name, '.md'), file: path, assets: [] })
    } else if (entry.isDirectory()) {
      sources.push(await findBundle(path))
    }
  }
  const slugs = sources.map((s) => s.slug)
  const duplicated = slugs.find((s, i) => slugs.indexOf(s) !== i)
  if (duplicated) throw new Error(`${dir}: ${duplicated} の記事が複数ある`)
  return sources
}

async function findBundle(dir: string): Promise<Source> {
  const files = (await readdir(dir, { recursive: true, withFileTypes: true }))
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => join(e.parentPath, e.name))
  // ディレクトリの直下にある .md だけを記事とみなす。サブディレクトリの .md は素材として扱う
  const articles = files.filter((f) => f.endsWith('.md') && relative(dir, f) === basename(f))
  if (articles.length !== 1) throw new Error(`${dir}: 記事の .md を 1 つだけ置いてください (${articles.length} 個ある)`)
  return {
    slug: basename(dir),
    file: articles[0],
    assets: files.filter((f) => f !== articles[0]).map((f) => ({ path: relative(dir, f), source: f })),
  }
}

async function parsePost({ slug, file, assets }: Source, now: Date): Promise<Post> {
  const { data, content } = matter(await readFile(file, 'utf8'))
  if (typeof data.title !== 'string') throw new Error(`${file}: title がない`)
  const publishedAt = new Date(data.published_at)
  if (Number.isNaN(publishedAt.getTime())) throw new Error(`${file}: published_at が日時でない`)

  const tree = (await parser.run(parser.parse(content))) as Root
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

  const firstParagraph = tree.children.find((n) => n.type === 'paragraph')
  return {
    slug,
    title: data.title,
    publishedAt: publishedAt.toISOString(),
    draft: data.draft === true,
    scheduled: publishedAt > now,
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    readMinutes: Math.max(1, Math.ceil(toString(tree).length / 500)),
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
