import { readFile } from 'node:fs/promises'
import type { APIRoute, GetStaticPaths } from 'astro'
import { getPosts } from '../../../lib/posts.ts'

// 記事のディレクトリに置いた画像などを、記事のページと同じ階層に出力する。記事から ./a.png のように相対パスで参照できる
export const getStaticPaths = (async () => {
  const posts = await getPosts()
  return posts.flatMap((post) =>
    post.assets.map((a) => ({ params: { slug: post.slug, asset: a.path }, props: { source: a.source } })),
  )
}) satisfies GetStaticPaths

export const GET: APIRoute = async ({ props }) => new Response(await readFile(props.source))
