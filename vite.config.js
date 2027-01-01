import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'

/* Writes /sw.js with the list of every built file and bundled image, so the whole app is available offline. */
function serviceWorker() {
  return {
    name: 'service-worker',
    apply: 'build',
    generateBundle(_, bundle) {
      const pub = ['favicon.svg', 'manifest.webmanifest', ...['img', 'icons'].flatMap((d) => readdirSync('public/' + d).map((f) => d + '/' + f))]
      const files = [...Object.keys(bundle).filter((f) => f !== 'index.html' && !/(cyrillic|greek|vietnamese).*\.woff2$/.test(f)), ...pub].map((f) => '/' + f) // fonts: Latin only (Icelandic included)
      const h = createHash('sha256').update(files.join()).update(readFileSync('src/sw.js'))
      for (const f of pub) h.update(readFileSync('public/' + f)) // a replaced photo or icon must reach installed apps
      const version = h.digest('hex').slice(0, 10)
      const source = readFileSync('src/sw.js', 'utf8').replace('__VERSION__', version).replace('__FILES__', JSON.stringify(files))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

// same headers as on Vercel, so a service missing from the Content-Security-Policy is blocked here too
const headers = Object.fromEntries(JSON.parse(readFileSync('vercel.json', 'utf8')).headers.find((h) => h.source === '/(.*)').headers.map((h) => [h.key, h.value]))

export default defineConfig({ plugins: [react(), serviceWorker()], preview: { headers },
  server: { proxy: { '/dati/strade': { target: 'https://gagnaveita.vegagerdin.is', changeOrigin: true, rewrite: () => '/api/faerd2017_1' } } },
  // libraries change rarely: in their own file, an update of the site downloads only the site's code
  build: { rollupOptions: { output: { manualChunks: (id) => (/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler|@supabase)\//.test(id) ? 'vendor' : undefined) } } } })
