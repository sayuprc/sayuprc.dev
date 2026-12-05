import type { APIRoute } from 'astro'

// サイトマップの場所は絶対 URL で書く決まりなので、SITE_URL から作る
export const GET: APIRoute = ({ site }) =>
  new Response(`User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap-index.xml', site)}\n`)
