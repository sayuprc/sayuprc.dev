import { resolve } from 'node:path'
import { defineCollection } from 'astro:content'
import { z } from 'astro/zod'
import { loadEnv } from 'vite'
import type { Post } from '../lib/content/post.ts'
import { loadPosts } from '../lib/content/loader.ts'

// コンテンツの設定は Node で動くので、.env は自分で読む
const env = loadEnv(process.env.NODE_ENV ?? 'development', process.cwd(), '')

const posts = defineCollection({
  loader: async () => {
    if (!env.CONTENT_DIR) throw new Error('CONTENT_DIR に記事の配置場所を指定してください')
    const posts = await loadPosts({ dir: resolve(env.CONTENT_DIR), includeUnpublished: env.PREVIEW === '1' })
    return posts.map((p) => ({ id: p.slug, ...p }))
  },
  schema: z.custom<Post>(),
})

export const collections = { posts }
