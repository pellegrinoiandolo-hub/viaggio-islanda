/* Alba, tramonto e crepuscolo calcolati sul telefono, senza rete, con le formule NOAA / suncalc. */
import { isDate } from './util'

const rad = Math.PI / 180, J1970 = 2440588, J2000 = 2451545, J0 = 0.0009, E = rad * 23.4397
const fromJ = (j: number) => new Date((j + 0.5 - J1970) * 864e5)
export const nextDay = (ymd: string, n = 1) => { const t = new Date(ymd + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10) }

function sun(ymd: string, lat: number, lon: number) {
  const lw = rad * -lon, phi = rad * lat, d = Date.parse(ymd + 'T12:00:00Z') / 864e5 - 0.5 + J1970 - J2000
  const n = Math.round(d - J0 - lw / (2 * Math.PI)), ds = J0 + lw / (2 * Math.PI) + n, M = rad * (357.5291 + 0.98560028 * ds)
  const L = M + rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + rad * 102.9372 + Math.PI, dec = Math.asin(Math.sin(E) * Math.sin(L))
  const transit = (a: number) => J2000 + a + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L), noon = transit(ds)
  /* Quando il sole passa all'altezza h (gradi): [sale, scende], oppure sta sempre sopra o sempre sotto. */
  const at = (h: number): [Date, Date] | 'above' | 'below' => {
    const c = (Math.sin(h * rad) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec))
    if (c < -1) return 'above'
    if (c > 1) return 'below'
    const set = transit(J0 + (Math.acos(c) + lw) / (2 * Math.PI) + n)
    return [fromJ(2 * noon - set), fromJ(set)]
  }
  return { at, noon: fromJ(noon), low: Math.abs(lat + dec / rad) - 90 } // low: altezza del sole a mezzanotte
}

export type Light = { rise?: Date; set?: Date; hours: number; dark: [Date, Date] | null; low: number }
/* La luce di un giorno e della notte che lo segue. `dark`: sole almeno 6 gradi sotto l'orizzonte, abbastanza per un'aurora. */
export function daylight(ymd: string, lat: number, lon: number): Light | null {
  if (!isDate(ymd) || !isFinite(lat) || !isFinite(lon)) return null
  const s = sun(ymd, lat, lon), t = sun(nextDay(ymd), lat, lon), r = s.at(-0.833), dusk = s.at(-6), dawn = t.at(-6)
  const from = dusk === 'below' ? s.noon : dusk === 'above' ? null : dusk[1], to = dawn === 'below' ? t.noon : dawn === 'above' ? null : dawn[0]
  return { rise: Array.isArray(r) ? r[0] : undefined, set: Array.isArray(r) ? r[1] : undefined, hours: Array.isArray(r) ? (+r[1] - +r[0]) / 36e5 : r === 'above' ? 24 : 0, dark: from && to ? [from, to] : null, low: Math.min(s.low, t.low) }
}
export const nightWord = (l: Light | null) => (!l ? '' : !l.dark ? 'Notte chiara: il sole resta poco sotto l\'orizzonte' : l.low > -12 ? 'Buio leggero: aurora solo se forte, verso mezzanotte' : 'Notte buia')

/* Ora e data in un fuso. Uno sconosciuto vale come quello del telefono. */
const inZone = (d: Date | number, zone: string, lang: string, o: Intl.DateTimeFormatOptions) => { try { return new Intl.DateTimeFormat(lang, { ...o, timeZone: zone || undefined }).format(d) } catch { return new Intl.DateTimeFormat(lang, o).format(d) } }
export const clock = (d: Date | number, zone = '') => inZone(d, zone, 'it-IT', { hour: '2-digit', minute: '2-digit' })
export const dateIn = (d: Date | number, zone = '') => inZone(d, zone, 'en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' })
