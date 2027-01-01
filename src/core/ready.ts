import { kv } from './kv'
import { wanted, keepPhotos } from './photos'
import { skyOf, stopsOf } from './plan'
import { refresh } from './store'
import type { Box, Item } from './types'
import { isDate, point, today, ymd } from './util'
import { skyKey, weather, type Weather } from './weather'

export type Check = { name: string; ok: boolean | null; text: string; day?: number }
const ahead = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return ymd(d) }
/* Open-Meteo prevede 16 giorni, oggi compreso. */
const skies = (days: Item[], places: Item[]) => days.flatMap((d, i) => { const at = skyOf(stopsOf({ n: i + 1 }, places)); return at && isDate(d.date) && d.date >= today() && d.date <= ahead(15) ? [{ at, date: d.date }] : [] })
const keysOf = async (name: string) => new Set('caches' in window && (await caches.has(name)) ? (await (await caches.open(name)).keys()).map((r) => r.url) : [])
/* Una tessera già vista che contiene il punto, a un ingrandimento utile. */
const seen = (tiles: Set<string>, [lat, lon]: [number, number]) => Array.from({ length: 11 }, (_, i) => i + 7).some((z) => {
  const n = 2 ** z, a = (lat * Math.PI) / 180
  return tiles.has(`https://tile.openstreetmap.org/${z}/${Math.floor(((lon + 180) / 360) * n)}/${Math.floor(((1 - Math.asinh(Math.tan(a)) / Math.PI) / 2) * n)}.png`)
})

/* Cosa c'è davvero su questo telefono, guardando le memorie. `null`: non si può ancora avere. */
export async function inspect(trip: string, box: Box, days: Item[], places: Item[], pending: number): Promise<Check[]> {
  const app = !!(await navigator.serviceWorker?.getRegistration())?.active && (await caches.keys()).some((k) => k.startsWith('app-'))
  const had = await kv.get<{ at: number }>('state:' + trip), pics = await keysOf('foto-v1'), want = wanted(box), got = want.filter((u) => pics.has(u)).length
  const sky = skies(days, places), fresh = (await Promise.all(sky.map((s) => kv.get<Weather>(skyKey(s.at, s.date))))).filter((w) => w && Date.now() - w.at < 864e5).length
  const tiles = await keysOf('tiles-v1'), spots = days.flatMap((_, i) => stopsOf({ n: i + 1 }, places).flatMap((s) => { const at = point(s); return at ? [{ n: i + 1, ok: seen(tiles, at) }] : [] })), lost = spots.find((s) => !s.ok)
  return [
    { name: 'Sito', ok: app, text: app ? 'Si apre anche senza rete' : 'Si salva da solo alla prima visita con la rete' },
    { name: 'Piano del viaggio', ok: !!had && !pending, text: pending ? (pending === 1 ? '1 modifica da inviare' : pending + ' modifiche da inviare') : had ? 'Copia del ' + new Date(had.at).toLocaleString('it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : 'Non ancora salvato' },
    { name: 'Foto', ok: got === want.length, text: want.length ? `${got} su ${want.length}` : 'Nessuna da salvare' },
    { name: 'Meteo', ok: sky.length ? fresh === sky.length : null, text: sky.length ? `${fresh} giorni su ${sky.length}, per i prossimi 16` : 'Si può avere da 16 giorni prima' },
    { name: 'Mappa', ok: spots.length ? !lost : null, text: spots.length ? `${spots.filter((s) => s.ok).length} tappe su ${spots.length} già viste. Si salva aprendo la mappa di ogni giorno` : 'Nessuna tappa con una posizione', day: lost?.n },
  ]
}
export async function download(box: Box, days: Item[], places: Item[]) {
  navigator.storage?.persist?.().catch(() => {}) // chiede al telefono di non buttare le copie quando manca spazio
  await Promise.all([refresh(), keepPhotos(box, true), ...skies(days, places).map((s) => weather(s.at, s.date))])
}
