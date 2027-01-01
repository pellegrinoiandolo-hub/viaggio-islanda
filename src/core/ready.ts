import { kv } from './kv'
import { gone, keepPhotos, srcOf, wanted } from './photos'
import { coverOf, gemsOf, mapKey, skyOf, stopsOf } from './plan'
import { refresh } from './store'
import type { Box, Check, Ctx, Item, Section } from './types'
import { isDate, point, str, today, ymd } from './util'
import { skyKey, weather, type Weather } from './weather'

const ahead = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return ymd(d) }
/* Open-Meteo prevede 16 giorni, oggi compreso. */
const skies = (days: Item[], places: Item[]) => days.flatMap((d, i) => { const at = skyOf(stopsOf({ n: i + 1 }, places)); return at && isDate(d.date) && d.date >= today() && d.date <= ahead(15) ? [{ at, date: d.date }] : [] })
const keysOf = async (name: string) => new Set('caches' in window && (await caches.has(name)) ? (await (await caches.open(name)).keys()).map((r) => r.url) : [])
/* Cosa c'è davvero su questo telefono, guardando le memorie. `null`: non si può ancora avere. */
export async function inspect(t: Ctx, box: Box, pending: number, sections: Section[]): Promise<Check[]> {
  const trip = t.trip.id, days = t.col('days'), places = t.col('places')
  const app = !!(await navigator.serviceWorker?.getRegistration())?.active && (await caches.keys()).some((k) => k.startsWith('app-'))
  const had = await kv.get<{ at: number }>('state:' + trip), pics = await keysOf('foto-v1'), bad = new Set(await gone()), all = wanted(box), want = all.filter((u) => pics.has(u) || !bad.has(u)), got = want.filter((u) => pics.has(u)).length
  const url = (src?: string) => src && new URL(srcOf(src), location.href).href, missing = all.filter((u) => !want.includes(u)).map((u) => {
    const p = box.photos.find((p) => url('foto:' + p.path) === u), i = box.items.find((r) => url(coverOf(r.col, { ...r.data, id: r.id, o: r.o })) === u)?.data
    return p ? p.cap || p.label || 'una foto senza didascalia' : 'la copertina di ' + (str(i?.name) || str(i?.title) || 'una voce')
  })
  const sky = skies(days, places), fresh = (await Promise.all(sky.map((s) => kv.get<Weather>(skyKey(s.at, s.date))))).filter((w) => w && Date.now() - w.at < 864e5).length
  const tiles = await keysOf('tiles-v1'), maps = (await Promise.all(days.map(async (_, i) => { // la mappa di un giorno c'è se ci sono ancora le tessere viste aprendola
    const d = { n: i + 1 }, spots = [...stopsOf(d, places), ...gemsOf(d, places)]
    return spots.some(point) ? [{ ...d, ok: (await kv.get<string[]>(mapKey(spots)))?.every((u) => tiles.has(u)) ?? false }] : []
  }))).flat(), lost = maps.find((m) => !m.ok), open = maps.filter((m) => m.ok).length
  return [
    { name: 'Sito', ok: app, text: app ? 'Si apre anche senza rete' : 'Si salva da solo alla prima visita con la rete' },
    { name: 'Piano del viaggio', ok: !!had && !pending, text: pending ? (pending === 1 ? '1 modifica da inviare' : pending + ' modifiche da inviare') : had ? 'Copia del ' + new Date(had.at).toLocaleString('it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : 'Non ancora salvato' },
    { name: 'Foto', ok: got === want.length, text: (want.length ? `${got} su ${want.length}` : 'Nessuna da salvare') + (missing.length ? `. Il file non esiste più: ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? ` e altre ${missing.length - 5}` : ''}` : '') },
    { name: 'Meteo', ok: sky.length ? fresh === sky.length : null, text: sky.length ? `${fresh} giorni su ${sky.length}, per i prossimi 16` : 'Si può avere da 16 giorni prima' },
    { name: 'Mappa', ok: maps.length ? !lost : null, text: maps.length ? `${open} ${open === 1 ? 'giorno' : 'giorni'} su ${maps.length}. Si salva aprendo la mappa di ogni giorno` : 'Nessuna tappa con una posizione', day: lost?.n },
    ...(await Promise.all(sections.map((s) => s.keep?.check(t)))).filter((c) => c != null),
  ]
}
export async function download(t: Ctx, box: Box, sections: Section[]) {
  navigator.storage?.persist?.().catch(() => {}) // chiede al telefono di non buttare le copie quando manca spazio
  await Promise.all([refresh(), keepPhotos(box, true), ...skies(t.col('days'), t.col('places')).map((s) => weather(s.at, s.date)), ...sections.map((s) => s.keep?.get(t).catch(() => {}))])
}
