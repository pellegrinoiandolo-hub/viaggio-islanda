/* L'app senza rete. vite.config.js riempie VERSION e FILES e scrive /sw.js. Le foto di un viaggio le scarica src/core/photos.ts. */
const VERSION = '__VERSION__', FILES = __FILES__
const APP = 'app-' + VERSION, PHOTOS = 'foto-v1', TILES = 'tiles-v1', MAX_TILES = 3000

self.addEventListener('install', (e) => e.waitUntil(caches.open(APP).then((c) => c.addAll(['/', ...FILES])).then(() => self.skipWaiting())))
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => ![APP, PHOTOS, TILES].includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim())))

// Le immagini chieste da una pagina tornano "opache": non si possono controllare. Prima si chiedono in modo leggibile.
const readable = (req) => (req.mode === 'no-cors' ? fetch(req.url, { mode: 'cors', credentials: 'same-origin' }).catch(() => fetch(req)) : fetch(req))
async function keep(name, req, max) {
  const r = await readable(req)
  if (r.ok) try { // una memoria piena non deve impedire all'immagine di comparire
    const c = await caches.open(name)
    await c.put(req.url, r.clone())
    if (max) { const ks = await c.keys(); await Promise.all(ks.slice(0, Math.max(0, ks.length - max)).map((k) => c.delete(k))) }
  } catch {}
  return r
}
const ANY = { ignoreVary: true } // la stessa richiesta con o senza Origin è lo stesso file
const saved = async (name, req) => (await caches.open(name)).match(req.url, ANY)

self.addEventListener('fetch', (e) => {
  const req = e.request, u = new URL(req.url), own = u.origin === location.origin
  if (req.method !== 'GET' || (own && u.pathname.startsWith('/dati/'))) return // dati dal vivo: la copia la tiene la pagina
  if (req.mode === 'navigate') return e.respondWith((async () => { // dalla rete, oppure salvata se la rete manca o non risponde in 3 secondi
    const had = await caches.match('/', ANY), net = fetch(req)
    if (!had) return net
    const r = await Promise.race([net.catch(() => null), new Promise((z) => setTimeout(z, 3000))])
    return r && r.ok ? r : had
  })())
  if (own && u.pathname.startsWith('/img/')) return e.respondWith((async () => { // subito quella salvata, intanto si aggiorna
    const had = await saved(PHOTOS, req), net = keep(PHOTOS, req)
    if (had) e.waitUntil(net.catch(() => {}))
    return had || net
  })())
  if (own) return e.respondWith(saved(APP, req).then((had) => had || fetch(req)))
  if (u.hostname === 'tile.openstreetmap.org') return e.respondWith(saved(TILES, req).then((had) => had || keep(TILES, req, MAX_TILES)))
  if (u.hostname.endsWith('.supabase.co') && u.pathname.startsWith('/storage/v1/object/public/')) e.respondWith(saved(PHOTOS, req).then((had) => had || keep(PHOTOS, req)))
})
