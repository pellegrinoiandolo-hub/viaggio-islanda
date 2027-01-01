import { useEffect, useState } from 'react'
import { stopsOf, type Day, type Stop } from './plan'
import { kv } from './kv'
import { useStore } from './store'
import type { Item } from './types'
import { point } from './util'

type P = [number, number]
type Road = { km: number; line: P[] }[] // un tratto per ogni coppia di punti

/* Toglie i punti a meno di circa 150 m dal precedente: la linea è uguale e pesa molto meno. */
const thin = (l: P[]) => { const out: P[] = []; l.forEach((p, i) => { const q = out.at(-1); if (!q || i === l.length - 1 || Math.abs(p[0] - q[0]) > 0.0013 || Math.abs(p[1] - q[1]) > 0.003) out.push(p) }); return out }

/* Strada in auto tra i punti, dal server pubblico OSRM, tenuta sul telefono. null: non si sa. */
export async function road(pts: P[]): Promise<Road | null> {
  if (pts.length < 2) return []
  const key = pts.map(([a, b]) => b.toFixed(4) + ',' + a.toFixed(4)).join(';'), had = await kv.get<Road>('strada:' + key)
  if (had) return had
  try {
    const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${key}?overview=false&steps=true&geometries=geojson`, { signal: AbortSignal.timeout(15000) }), j = await r.json()
    if (j.code !== 'Ok') return null
    const out: Road = j.routes[0].legs.map((l: any) => ({ km: Math.round(l.distance / 1000), line: thin(l.steps.flatMap((s: any) => s.geometry.coordinates).map(([x, y]: P) => [+y.toFixed(4), +x.toFixed(4)])) }))
    kv.set('strada:' + key, out)
    return out
  } catch { return null }
}

/* I punti della strada di un giorno: l'ultima tappa dei giorni prima, poi le sue. */
export function dayPoints(days: Day[], n: number, places: Item[]): P[] {
  const from = days.slice(0, Math.max(0, n - 1)).flatMap((d) => stopsOf(d, places)).filter(point).at(-1)
  return [...(from ? [from] : []), ...stopsOf({ n }, places).filter(point)].map((p) => point(p)!)
}
/* La strada di più percorsi, chiesta uno alla volta. undefined: in arrivo, null: non si sa. */
export function useRoads(list: P[][]) {
  const key = JSON.stringify(list), { offline } = useStore(), [got, setGot] = useState<{ key: string; roads: (Road | null)[] }>({ key: '', roads: [] })
  useEffect(() => {
    let on = true
    ;(async () => { const roads: (Road | null)[] = []; for (const pts of JSON.parse(key) as P[][]) { roads.push(await road(pts)); if (!on) return; setGot({ key, roads: [...roads] }) } })()
    return () => { on = false }
  }, [key, offline])
  return got.key === key ? got.roads : []
}

/* Le tappe di un giorno con i chilometri dalla tappa prima (per la prima, dall'ultima del giorno precedente). */
export function useDayRoad(days: Day[], n: number, places: Item[]) {
  const here = stopsOf({ n }, places), at = here.filter(point), pts = dayPoints(days, n, places), from = pts.length > at.length
  const key = JSON.stringify(pts), { offline } = useStore()
  const [got, setGot] = useState<{ key: string; road: Road | null }>()
  useEffect(() => { let on = true; road(JSON.parse(key)).then((road) => { if (on) setGot({ key, road }) }); return () => { on = false } }, [key, offline]) // offline: si riprova quando torna la rete
  const r = got?.key === key ? got.road : undefined, skip = from ? 0 : 1
  return { stops: here.map((s): Stop => ({ ...s, km: r?.[at.indexOf(s) - skip]?.km })), legs: r, straight: pts }
}
