import { coverOf } from './plan'
import type { Box } from './types'
import { photoUrl } from './remote'

export const srcOf = (cover: string) => (cover.startsWith('foto:') ? photoUrl(cover.slice(5)) : '/' + cover)
let busy = false
/* Tiene sul telefono le copertine del viaggio aperto (non di tutti), quattro alla volta. Lo stesso nome è usato da src/sw.js. */
export async function keepPhotos({ items, photos }: Box) {
  if (busy || !('caches' in window) || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return
  busy = true
  try {
    const c = await caches.open('foto-v1'), had = new Set((await c.keys()).map((r) => r.url))
    const todo = [...new Set(items.map((r) => coverOf(r.col, { ...r.data, id: r.id, o: r.o }, photos)).filter((x) => x !== undefined).map((x) => new URL(srcOf(x), location.href).href))].filter((u) => !had.has(u))
    while (todo.length && navigator.onLine) await Promise.all(todo.splice(0, 4).map((u) => c.add(u).catch(() => {})))
  } catch {} finally { busy = false }
}
