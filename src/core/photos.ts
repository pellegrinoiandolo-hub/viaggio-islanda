import { coverOf } from './plan'
import type { Box, Photo } from './types'
import { photoUrl } from './remote'

export const srcOf = (cover: string) => (cover.startsWith('foto:') ? photoUrl(cover.slice(5)) : '/' + cover)
/* Le foto della spesa sono scontrini: si vedono solo lì. */
export const shared = (photos: Photo[]) => photos.filter((p) => p.col !== 'costs')
let busy = false
/* Tiene sul telefono le copertine e le foto del gruppo del viaggio aperto (non di tutti), quattro alla volta. Lo stesso nome è usato da src/sw.js. */
export async function keepPhotos({ items, photos }: Box) {
  if (busy || !('caches' in window) || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return
  busy = true
  try {
    const c = await caches.open('foto-v1'), had = new Set((await c.keys()).map((r) => r.url))
    const todo = [...new Set([...items.map((r) => coverOf(r.col, { ...r.data, id: r.id, o: r.o }, photos)), ...shared(photos).map((p) => 'foto:' + p.path)].filter((x) => x !== undefined).map((x) => new URL(srcOf(x), location.href).href))].filter((u) => !had.has(u))
    while (todo.length && navigator.onLine) await Promise.all(todo.splice(0, 4).map((u) => c.add(u).catch(() => {})))
  } catch {} finally { busy = false }
}
