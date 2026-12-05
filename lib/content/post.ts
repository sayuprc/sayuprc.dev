export type Post = {
  slug: string
  title: string
  publishedAt: string
  draft: boolean
  scheduled: boolean
  tags: string[]
  readMinutes: number
  excerpt: string
  toc: { id: string; text: string; depth: number }[]
  html: string
  // 記事と同じディレクトリに置いた画像など。path は記事のページからの相対パス、source は元のファイルの絶対パス
  assets: { path: string; source: string }[]
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' })
}

export function allTags(posts: Post[]): string[] {
  return [...new Set(posts.flatMap((p) => p.tags))].sort()
}
