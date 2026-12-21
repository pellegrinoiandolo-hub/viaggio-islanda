/* Sunrise, sunset and twilight, computed on the device (no network), after the NOAA / suncalc formulas.
   Iceland keeps UTC all year, so times are shown in UTC. */
import { dayNum } from './util.js'

const rad = Math.PI / 180, J1970 = 2440588, J2000 = 2451545, J0 = 0.0009, E = rad * 23.4397
const toDays = (ms) => ms / 864e5 - 0.5 + J1970 - J2000
const fromJ = (j) => new Date((j + 0.5 - J1970) * 864e5)

function sun(ymd, lat, lon) {
  const lw = rad * -lon, phi = rad * lat, d = toDays(Date.parse(ymd + 'T12:00:00Z'))
  const n = Math.round(d - J0 - lw / (2 * Math.PI))
  const ds = J0 + lw / (2 * Math.PI) + n
  const M = rad * (357.5291 + 0.98560028 * ds)
  const L = M + rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + rad * 102.9372 + Math.PI
  const dec = Math.asin(Math.sin(E) * Math.sin(L))
  const transit = (a) => J2000 + a + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L)
  const noon = transit(ds)
  const at = (h) => { // [rise, set] for the altitude h in degrees, or null if the sun never crosses it that day
    const c = (Math.sin(h * rad) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec))
    if (c < -1 || c > 1) return null
    const set = transit(J0 + (Math.acos(c) + lw) / (2 * Math.PI) + n)
    return [fromJ(noon - (set - noon)), fromJ(set)]
  }
  return { at, low: lat + dec / rad - 90 } // low: height of the sun at solar midnight, in degrees
}

export const hm = (t) => t ? t.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) : '—'
const next = (ymd) => { const t = new Date(ymd + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10) }

/* Everything about the light of one day, and of the night that follows it. */
export function daylight(ymd, lat, lon) {
  if (!ymd || !isFinite(lat) || !isFinite(lon)) return null
  const s = sun(ymd, lat, lon), r = s.at(-0.833), s2 = sun(next(ymd), lat, lon)
  const dusk = s.at(-6), dawn = s2.at(-6) // the sky is dark enough for an aurora between the end and the start of civil twilight
  return {
    rise: r?.[0], set: r?.[1], hours: r ? (r[1] - r[0]) / 36e5 : (s.low > 0 ? 24 : 0),
    dark: dusk && dawn ? [dusk[1], dawn[0]] : null, low: Math.min(s.low, s2.low),
  }
}

/* Where a day is: the middle of the places of the programme for that day, else Reykjavík. */
export function dayPoint(places, n) {
  const p = places.filter((x) => !x.gem && dayNum(x.day) === n && x.lat !== '' && x.lon !== '' && isFinite(+x.lat) && isFinite(+x.lon) && x.lat != null)
  if (!p.length) return { lat: 64.1466, lon: -21.9426, name: 'Reykjavík' }
  return { lat: p.reduce((a, x) => a + +x.lat, 0) / p.length, lon: p.reduce((a, x) => a + +x.lon, 0) / p.length, name: p[p.length - 1].name }
}

/* How dark the night gets, in words. */
export function nightWord(l) {
  if (!l) return ''
  if (!l.dark) return 'Notte chiara: il sole resta poco sotto l\'orizzonte'
  if (l.low > -12) return 'Buio leggero: aurora solo se forte, verso mezzanotte'
  return 'Notte buia'
}
