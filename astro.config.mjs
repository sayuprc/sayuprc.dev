// @ts-check
import process from 'node:process'
import sitemap from '@astrojs/sitemap'
import { defineConfig } from 'astro/config'
import { loadEnv } from 'vite'

// astro.config の評価時には .env がまだ読み込まれていないので、自分で読む
const env = loadEnv(process.env.NODE_ENV ?? 'development', process.cwd(), '')
if (!env.SITE_URL) throw new Error('SITE_URL にサイトの URL を指定してください')

export default defineConfig({
  site: env.SITE_URL,
  integrations: [sitemap()],
  // サイト内のリンクにマウスを乗せた時点でページを読み込んでおき、押したときにすぐ開けるようにする
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  // トップページを作り込むまではブログだけ公開する。Cloudflare では public/_redirects の転送が先に効く。
  // こちらは Cloudflare を通さない pnpm dev などのために残す
  redirects: { '/': '/blog/' },
})
