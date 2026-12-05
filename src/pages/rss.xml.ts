import rss from '@astrojs/rss'
import type { APIRoute } from 'astro'
import { getPosts } from '../lib/posts.ts'

export const GET: APIRoute = async ({ site }) => {
  // 下書きと予約公開の記事はプレビューでも配信しない
  const posts = (await getPosts()).filter((p) => !p.draft && !p.scheduled)
  return rss({
    title: 'sayuprc',
    description: 'sayuprc のブログ',
    site: site!,
    items: posts.map((p) => ({
      title: p.title,
      link: `/blog/${p.slug}/`,
      pubDate: new Date(p.publishedAt),
      description: p.excerpt,
      categories: p.tags,
    })),
  })
}
