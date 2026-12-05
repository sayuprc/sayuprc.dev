import { getCollection } from 'astro:content'
import type { Post } from '../../lib/content/post.ts'

export async function getPosts(): Promise<Post[]> {
  const entries = await getCollection('posts')
  return entries.map((e) => e.data).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
}
