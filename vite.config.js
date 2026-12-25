import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

/** `npm run preview` sends the same security headers as the real site, so problems show up here first. */
const everywhere = readFileSync(new URL('./public/_headers', import.meta.url), 'utf8').split(/\n(?=\/)/)[0]
const headers = Object.fromEntries(everywhere.split('\n').slice(1).filter((l) => l.trim()).map((l) => {
  const at = l.indexOf(':')
  return [l.slice(0, at).trim(), l.slice(at + 1).trim()]
}))

/** Link previews need a full address. Set SITE_URL when building if the site moves. */
const site = (process.env.SITE_URL || 'https://paisa-nagar.priyanshjhaa17.workers.dev').replace(/\/$/, '')

export default defineConfig({
  // Do not give these files a long Cache-Control. While an update spreads, the host can answer a new file name
  // with index.html, and a browser told to keep that would show a blank page for as long as it was told to.
  // The name is not 'assets' because some browsers kept such an answer under that path.
  build: { assetsDir: 'files' },
  preview: { port: 4183, strictPort: true, headers },
  plugins: [{ name: 'site-address', transformIndexHtml: (html) => html.replaceAll('%SITE%', site) }],
})
