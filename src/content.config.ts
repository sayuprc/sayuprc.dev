import { resolve } from 'node:path'
import { z } from 'astro/zod'
import { defineCollection } from 'astro:content'
import { loadEnv } from 'vite'
import { loadPosts } from '../lib/content/loader.ts'
import type { Post } from '../lib/content/post.ts'
import type { Project } from '../lib/content/project.ts'
import { loadProjects } from '../lib/content/projects.ts'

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

// プロジェクトは無くてもサイトは作れるので、PROJECTS_DIR がなければ projects のセクションを出さない
const projects = defineCollection({
  loader: async () => {
    if (!env.PROJECTS_DIR) return []
    const projects = await loadProjects(resolve(env.PROJECTS_DIR))
    return projects.map((p) => ({ id: p.slug, ...p }))
  },
  schema: z.custom<Project>(),
})

export const collections = { posts, projects }
