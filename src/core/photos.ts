import { kv } from './kv'
import { coverOf } from './plan'
import type { Box, Photo } from './types'
import { photoUrl } from './remote'

export const srcOf = (cover: string) => (cover.startsWith('foto:') ? photoUrl(cover.slice(5)) : '/' + cover)
/* Le foto della spesa sono scontrini: si vedono solo lì. */
export const shared = (photos: Photo[]) => photos.filter((p) => p.col !== 'costs')
/* Gli indirizzi di copertine e foto del gruppo del viaggio aperto. */
export const wanted = ({ items, photos }: Box) => [...new Set([...items.map((r) => coverOf(r.col, { ...r.data, id: r.id, o: r.o }, photos)), ...shared(photos).map((p) => 'foto:' + p.path)].filter((x) => x !== undefined).map((x) => new URL(srcOf(x), location.href).href))]
/* Foto il cui file non esiste più, viste l'ultima volta che si è provato a salvarle. */
export const gone = async () => (await kv.get<string[]>('perse')) ?? []
let busy: Promise<void> | null = null
/* Le tiene sul telefono (non quelle di tutti i viaggi), quattro alla volta. Lo stesso nome è usato da src/sw.js. Col risparmio dati solo se richiesto. */
export function keepPhotos(box: Box, asked = false): Promise<void> {
  if (!('caches' in window) || (!asked && (navigator as { connection?: { saveData?: boolean } }).connection?.saveData)) return Promise.resolve()
  return (busy ??= (async () => {
    const c = await caches.open('foto-v1'), had = new Set((await c.keys()).map((r) => r.url)), todo = wanted(box).filter((u) => !had.has(u))
    const lost = new Set(await gone()), before = [...lost].join()
    while (todo.length && navigator.onLine) await Promise.all(todo.splice(0, 4).map(async (u) => {
      const r = await fetch(u), pic = r.ok && /^image\//.test(r.headers.get('content-type') ?? '') // per un file che manca il sito risponde con la sua pagina
      if (pic) { await c.put(u, r); lost.delete(u) } else if (r.ok || r.status === 400 || r.status === 404) lost.add(u)
    }).map((x) => x.catch(() => {})))
    if ([...lost].join() !== before) await kv.set('perse', [...lost])
  })().catch(() => {}).finally(() => { busy = null }))
}
