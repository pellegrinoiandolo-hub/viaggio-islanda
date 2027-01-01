export const str = (v: unknown) => (v == null ? '' : String(v)).trim()
export const lines = (v: unknown) => str(v).split('\n').map((s) => s.trim()).filter(Boolean)
/* Per confrontare i nomi: senza accenti, maiuscole e lettere islandesi. */
export const fold = (v: unknown) => str(v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ðþæøß]/g, (c) => ({ ð: 'd', þ: 'th', æ: 'ae', ø: 'o', ß: 'ss' })[c]!)
export const safeUrl = (v: unknown) => (/^https:\/\//i.test(str(v)) ? str(v) : '')
/* Il primo numero di telefono dentro un testo, pronto per tel: */
export const telOf = (v: unknown) => (str(v).match(/\+?\d(?:[\d\s().-]*\d)?/)?.[0] ?? '').replace(/[^+\d]/g, '')
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
export const ymd = (d: Date) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
export const today = () => ymd(new Date())
export const isDate = (v: unknown): v is string => /^\d{4}-\d{2}-\d{2}$/.test(str(v)) && !isNaN(+new Date(str(v) + 'T12:00'))
/* Il rientro prima della partenza. Con una data sola non si sa. */
export const backwards = (start: unknown, end: unknown) => isDate(start) && isDate(end) && end < start
export const fdate = (s: unknown, o: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }) => (isDate(s) ? new Date(s + 'T12:00').toLocaleDateString('it-IT', o) : '')
/* "7–14 agosto 2027", "30 luglio – 3 agosto 2027" */
export const fromTo = (a: string, b: string) => {
  const end = fdate(b, { day: 'numeric', month: 'long', year: 'numeric' }), part: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }
  if (a.slice(0, 4) === b.slice(0, 4)) delete part.year
  if (a.slice(0, 7) === b.slice(0, 7)) return a === b ? end : fdate(a, { day: 'numeric' }) + '–' + end
  return fdate(a, part) + ' – ' + end
}
/* "venerdì 1 agosto, 20:15" */
export const longTime = (ms: number) => new Date(ms).toLocaleString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
export const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/* "Giorno 4" e "4" sono lo stesso giorno; senza un numero, nessun giorno. */
export const dayNum = (v: unknown) => { const m = str(v).match(/\d+/); return m ? +m[0] : 0 }
/* Le coordinate possono essere testo, vuote o mancare: 0 non è un valore che qualcuno ha scritto. */
export const point = (i: { [f: string]: unknown }): [number, number] | null => {
  const a = str(i.lat), b = str(i.lon)
  return a && b && isFinite(+a) && isFinite(+b) ? [+a, +b] : null
}
/* Un numero scritto a mano: "12.500" e "1.250,00" hanno le migliaia, "12,5" e "12.5" i decimali. Nelle coordinate il punto è sempre un decimale. */
export const parseNum = (v: string, coord = false) => {
  let t = v.replace(/[\s€]/g, '')
  if (!coord && /^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replaceAll('.', '')
  else if (!coord && /^-?\d{1,3}(,\d{3})+\.\d+$/.test(t)) t = t.replaceAll(',', '')
  return /^-?\d+([.,]\d+)?$/.test(t) ? Number(t.replace(',', '.')) : NaN
}
/* "1000", "12,50": i centesimi solo se ci sono. */
export const money = (n: number) => { const d = Math.abs(n - Math.round(n)) < 0.005 ? 0 : 2; return n.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d }) }
export const eur = (n: number) => money(n) + ' €'
export const goTo = ([a, b]: [number, number]) => `https://www.google.com/maps/dir/?api=1&destination=${a},${b}`
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
export async function sha256(s: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
}
