import { z } from 'astro/zod'

// プロジェクトの .md のフロントマター。書き間違いに気づけるよう、知らないキーがあるとエラーにする
export const projectFrontmatter = z.strictObject({
  title: z.string().min(1),
  // カードの左上に出す種類。例: oss, service
  kind: z.string().min(1),
  // カードに出す短い説明。本文はプロジェクトのページに出す
  description: z.string().min(1),
  tech: z.array(z.string()).default([]),
  // リポジトリやサイトの URL
  url: z.url().optional(),
  // 小さいほど前に並べる
  order: z.number(),
})

export type Project = z.infer<typeof projectFrontmatter> & {
  slug: string
  html: string
}
