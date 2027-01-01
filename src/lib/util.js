export const lines = (t) => String(t || '').split('\n').map((s) => s.trim()).filter(Boolean)
export const safeUrl = (u) => (/^https:\/\//i.test(u || '') ? u : '')
export const gq = (q) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q)
export const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
export const today = () => ymd(new Date())
export const daysTo = (s) => s ? Math.round((new Date(s + 'T12:00') - new Date(today() + 'T12:00')) / 864e5) : null
export const fdate = (s, o = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  s ? new Date(s + 'T12:00').toLocaleDateString('it-IT', o) : ''
export const dayNum = (s) => { const m = String(s || '').match(/\d+/); return m ? +m[0] : 99 }
export const eur = (n) => (+n || 0).toLocaleString('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
export const isk = (n) => Math.round(+n || 0).toLocaleString('it-IT') + ' ISK'
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
export const imgSrc = (v) => (/^img\/[\w.-]+$/.test(v || '') ? '/' + v : '')

export function routeLink(r) {
  const p = String(r || '').split(',').map((s) => s.trim()).filter(Boolean)
  if (p.length < 2) return ''
  const w = (x) => encodeURIComponent(x + ', Iceland')
  return 'https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=' + w(p[0]) +
    '&destination=' + w(p[p.length - 1]) + (p.length > 2 ? '&waypoints=' + p.slice(1, -1).map(w).join('%7C') : '')
}

export async function sha256(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
}

export async function shrink(file) {
  try {
    const bm = await createImageBitmap(file)
    const k = Math.min(1, 1800 / Math.max(bm.width, bm.height))
    const c = document.createElement('canvas')
    c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k)
    c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height)
    return await new Promise((res) => c.toBlob((b) => res(b || file), 'image/jpeg', 0.82))
  } catch { return file }
}

/* The places (with coordinates) a variant goes through: each line of `stops` names a place of the Luoghi list (case and accents ignored). */
const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ðþæ]/g, (c) => ({ 'ð': 'd', 'þ': 'th', 'æ': 'ae' })[c]).trim()
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function variantStops(v, places) {
  return lines(v?.stops).map((n) => {
    const f = fold(n)
    return places.find((p) => fold(p.name) === f) || places.find((p) => fold(p.name).startsWith(f)) || places.find((p) => f.length > 3 && fold(p.name).includes(f))
  }).filter((p) => p && p.lat !== '' && p.lon !== '' && p.lat != null && p.lon != null && isFinite(+p.lat) && isFinite(+p.lon))
}
