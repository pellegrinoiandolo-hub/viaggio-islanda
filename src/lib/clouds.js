/* Cloud cover for the nights of the trip, one saved forecast per stop so that it can be read without network. */
import { dayPoint } from './sun.js'

export const next = (ymd, n = 1) => { const t = new Date(ymd + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10) }
// Until 6 in the morning (Iceland = UTC) "tonight" is still the night that began yesterday.
export const tonight = () => new Date(Date.now() - 6 * 36e5).toISOString().slice(0, 10)
export const cloudKey = (p) => p.lat.toFixed(2) + ',' + p.lon.toFixed(2)
/* The trip nights the forecast reaches: 16 days, minus the last one because its night ends after them. */
export const nightsAhead = (days, places) => {
  const td = tonight(), end = next(td, 14)
  return days.map((d, i) => ({ day: d.date, p: dayPoint(places, i + 1) })).filter((x) => x.day >= td && x.day <= end)
}
export const savedClouds = () => { try { const c = JSON.parse(localStorage.getItem('isl-cloud')); return c?.by ? c : null } catch { return null } }

/* Hourly cloud cover for all the points in one request, kept for 1 hour: { t, by: { key: [[time, %], …] } }. */
export async function loadClouds(points) {
  const c = savedClouds(), ps = [...new Map(points.map((p) => [cloudKey(p), p])).values()]
  if (!ps.length || (c && Date.now() - c.t < 36e5 && ps.every((p) => c.by[cloudKey(p)]))) return c
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${ps.map((p) => p.lat.toFixed(3))}&longitude=${ps.map((p) => p.lon.toFixed(3))}&hourly=cloud_cover&timezone=GMT&forecast_days=16`)
  if (!r.ok) throw new Error('cloud ' + r.status)
  const list = [].concat(await r.json()) // one point comes as an object, more as a list in the same order
  const by = Object.fromEntries(ps.map((p, i) => [cloudKey(p), list[i].hourly.time.map((t, k) => [Date.parse(t + 'Z'), list[i].hourly.cloud_cover[k]]).filter((x) => x[1] != null)]))
  const fresh = { t: Date.now(), by }
  try { localStorage.setItem('isl-cloud', JSON.stringify(fresh)) } catch {}
  return fresh
}
