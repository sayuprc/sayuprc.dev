import type { APIRoute, GetStaticPaths } from 'astro'
import { renderOgp } from '../../lib/ogp.ts'
import { getPosts } from '../../lib/posts.ts'

export const getStaticPaths = (async () => {
  const posts = await getPosts()
  return posts.map((post) => ({ params: { slug: post.slug }, props: { post } }))
}) satisfies GetStaticPaths

export const GET: APIRoute = async ({ props }) =>
  new Response(new Uint8Array(await renderOgp(props.post)), { headers: { 'Content-Type': 'image/png' } })
