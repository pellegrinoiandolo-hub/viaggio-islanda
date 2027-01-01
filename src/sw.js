/* Service worker: the app works offline. Built by vite.config.js, which fills in VERSION and FILES. */
const VERSION = '__VERSION__', FILES = __FILES__
const APP = 'app-' + VERSION, RUN = 'run-v1', TILES = 'tiles-v1', MAX_TILES = 3000, MAX_RUN = 400

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(APP).then((c) => c.addAll(['/', ...FILES])).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('app-') && k !== APP).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})

// Images asked by a page come back unreadable ("opaque") and could not be checked or kept: ask for them openly first.
const readable = (req) => req.mode === 'no-cors' ? fetch(req.url, { mode: 'cors', credentials: 'same-origin' }).catch(() => fetch(req)) : fetch(req)

async function fromCache(cacheName, req, { limit } = {}) {
  const c = await caches.open(cacheName), hit = await c.match(req)
  if (hit) return hit
  const r = await readable(req)
  if (r.ok) { // a full cache must never stop the image from showing
    try {
      await c.put(req, r.clone())
      if (limit) c.keys().then((ks) => ks.length > limit && Promise.all(ks.slice(0, ks.length - limit).map((k) => c.delete(k)))).catch(() => {})
    } catch {}
  }
  return r
}
const timeout = (ms) => new Promise((res) => setTimeout(res, ms))

self.addEventListener('fetch', (e) => {
  const req = e.request, u = new URL(req.url)
  if (req.method !== 'GET' || (u.origin === location.origin && u.pathname.startsWith('/dati/'))) return // live data: the page keeps its own copy
  if (req.mode === 'navigate') { // the app's pages: index.html from the network, or the saved one if the network is missing or too slow (one bar in the highlands)
    e.respondWith((async () => {
      const saved = await caches.match('/', { ignoreSearch: true }), net = fetch(req)
      if (!saved) return net
      const r = await Promise.race([net.catch(() => null), timeout(3000)])
      return r && r.ok ? r : saved
    })())
    return
  }
  if (u.origin === location.origin) { e.respondWith(caches.match(req).then((hit) => hit || fromCache(RUN, req, { limit: MAX_RUN }))); return }
  if (u.hostname === 'tile.openstreetmap.org') { e.respondWith(fromCache(TILES, req, { limit: MAX_TILES })); return }
  if (u.hostname.endsWith('.supabase.co') && u.pathname.startsWith('/storage/v1/object/public/')) { e.respondWith(fromCache(RUN, req, { limit: MAX_RUN })); return }
})
