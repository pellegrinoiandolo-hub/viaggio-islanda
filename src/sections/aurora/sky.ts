import { kv } from '../../core/kv'
import { stopsOf } from '../../core/plan'
import { dateIn, daylight, nextDay, type Light } from '../../core/sun'
import type { Ctx, Item, Section } from '../../core/types'
import { isDate, point, str } from '../../core/util'

export type Spot = { at: [number, number]; name: string }
export type Clouds = { at: number; zone: string; hours: [time: number, percent: number][] }
export type Kp = { at: number; list: [time: number, kp: number][] }

const spot = (p: Item): Spot => ({ at: point(p)!, name: str(p.name) })
/* Dove si dorme la notte di un giorno: la sua ultima tappa, o quella dei giorni prima. Fuori dal viaggio (i = -1) il primo luogo con una posizione. */
export function spotOf(places: Item[], i: number): Spot | null {
  for (let n = i + 1; n > 0; n--) { const p = stopsOf({ n }, places).filter(point).at(-1); if (p) return spot(p) }
  const p = places.find((x) => !x.gem && point(x)) ?? places.find(point)
  return p ? spot(p) : null
}
export const cloudKey = ({ at: [a, b] }: Spot) => `nuvole:${a.toFixed(2)},${b.toFixed(2)}`
export const savedClouds = (s: Spot) => kv.get<Clouds>(cloudKey(s))
/* Nuvole ora per ora per 16 giorni (Open-Meteo), rilette dopo un'ora. */
export async function loadClouds(s: Spot): Promise<Clouds> {
  const had = await savedClouds(s)
  if (had && Date.now() - had.at < 36e5) return had
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${s.at[0]}&longitude=${s.at[1]}&hourly=cloud_cover&timeformat=unixtime&timezone=auto&forecast_days=16`, { signal: AbortSignal.timeout(15000) }), j = await r.json()
  if (!r.ok) throw new Error('nuvole')
  const out: Clouds = { at: Date.now(), zone: str(j.timezone), hours: (j.hourly.time as number[]).map((t, i): [number, number] => [t * 1000, j.hourly.cloud_cover[i]]).filter((x) => x[1] != null) }
  await kv.set(cloudKey(s), out)
  return out
}
export const savedKp = () => kv.get<Kp>('kp')
/* Attività geomagnetica dei prossimi 3 giorni (NOAA), riletta dopo 3 ore. Due formati: righe con la prima di intestazione, oppure oggetti. */
export async function loadKp(): Promise<Kp> {
  const had = await savedKp()
  if (had && Date.now() - had.at < 3 * 36e5) return had
  const r = await fetch('https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json', { signal: AbortSignal.timeout(15000) }), j = await r.json()
  const rows: any[] = Array.isArray(j[0]) ? j.slice(1).map((x: unknown[]) => Object.fromEntries(j[0].map((k: string, i: number) => [k, x[i]]))) : j
  const list = rows.map((x): [number, number] => [Date.parse(String(x.time_tag).replace(' ', 'T') + (/Z|[+-]\d\d:?\d\d$/.test(x.time_tag) ? '' : 'Z')), Number(x.kp)]).filter(([t, k]) => isFinite(t) && isFinite(k))
  if (!r.ok || !list.length) throw new Error('kp')
  const out = { at: Date.now(), list }
  await kv.set('kp', out)
  return out
}

/* La notte di una data in un posto: le ore di buio, le nuvole in quelle ore e l'attività più alta. */
export function night(day: string, s: Spot, kp?: Kp, cl?: Clouds) {
  const light = daylight(day, ...s.at), from = +(light?.dark?.[0] ?? 0), to = +(light?.dark?.[1] ?? 0)
  const hours = (cl?.hours ?? []).filter(([t]) => t >= from - 18e5 && t <= to), k = (kp?.list ?? []).filter(([t]) => t + 3 * 36e5 > from && t < to).map((x) => x[1])
  const clouds = hours.length ? Math.round(hours.reduce((a, x) => a + x[1], 0) / hours.length) : null, top = k.length ? Math.max(...k) : null
  return { day, s, light, zone: cl?.zone ?? '', hours, clouds, kp: top, say: verdict(light, top, clouds, s.at[0]) }
}
/* Più a sud serve più attività: in Islanda e nel nord della Norvegia basta Kp 2-3, a Oslo circa 5. */
function verdict(l: Light | null, kp: number | null, clouds: number | null, lat: number): ['yes' | 'maybe' | 'no' | '', string] {
  if (!l?.dark) return ['no', 'Troppo chiaro: il sole non scende abbastanza']
  if (kp == null || clouds == null) return ['', 'Previsione non ancora disponibile']
  const more = lat >= 62 ? 0 : lat >= 57 ? 2 : 4
  if (kp >= 3 + more && clouds < 40) return ['yes', 'Buone probabilità']
  if (kp >= 2 + more && clouds < 75) return ['maybe', 'Possibile: guardate verso nord']
  return ['no', clouds >= 75 ? 'Poco probabile: cielo coperto' : 'Poco probabile: attività debole']
}
/* Dopo mezzanotte "stanotte" è ancora la notte cominciata ieri, finché fa buio. */
export function tonight(at: (day: string) => Spot | null, zone: string) {
  const day = dateIn(Date.now(), zone), was = nextDay(day, -1), s = at(was), dark = s && daylight(was, ...s.at)?.dark
  return dark && Date.now() < +dark[1] ? was : day
}
export const spotOn = ({ col }: Ctx) => (day: string) => spotOf(col('places'), col('days').findIndex((d) => d.date === day))
/* Le notti del viaggio che la previsione raggiunge: 16 giorni, meno l'ultimo, la cui notte finisce dopo. */
export const ahead = (t: Ctx) => { const at = spotOn(t), now = dateIn(Date.now()); return t.col('days').flatMap((d) => { const s = isDate(d.date) && d.date >= now && d.date <= nextDay(now, 14) && at(d.date); return s ? [s] : [] }) }

const NAME = 'Nuvole per l\'aurora'
export const keep: Section['keep'] = {
  async check(t) {
    const all = ahead(t), had = await Promise.all(all.map(savedClouds)), ok = had.filter((c) => c && Date.now() - c.at < 864e5).length
    return all.length ? { name: NAME, ok: ok === all.length, text: `${ok} notti su ${all.length}` } : { name: NAME, ok: null, text: 'Si possono avere da 15 giorni prima' }
  },
  get: (t) => Promise.all([loadKp(), ...[...new Map(ahead(t).map((s) => [cloudKey(s), s])).values()].map(loadClouds)]),
}
