import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

/** `npm run preview` sends the same security headers as the real site, so problems show up here first. */
const everywhere = readFileSync(new URL('./public/_headers', import.meta.url), 'utf8').split(/\n(?=\/)/)[0]
const headers = Object.fromEntries(everywhere.split('\n').slice(1).filter((l) => l.trim()).map((l) => {
  const at = l.indexOf(':')
  return [l.slice(0, at).trim(), l.slice(at + 1).trim()]
}))

/** Link previews need a full address. Set SITE_URL on the host, or Cloudflare's own address is used. */
const site = (process.env.SITE_URL || process.env.CF_PAGES_URL || 'http://localhost:4183').replace(/\/$/, '')

export default defineConfig({
  preview: { port: 4183, strictPort: true, headers },
  plugins: [{ name: 'site-address', transformIndexHtml: (html) => html.replaceAll('%SITE%', site) }],
})
