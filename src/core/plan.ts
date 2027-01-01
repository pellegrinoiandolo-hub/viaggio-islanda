import type { Item, Photo } from './types'
import { dayNum, fold, lines, point } from './util'

export const DAY_COLORS = ['#7a2f2a', '#6b4a17', '#3c4650', '#1f4a33', '#2a3350', '#1b5c74', '#5a2f5c', '#4d4a1c']
export type Day = Item & { n: number; color: string; cover?: string }
export type Stop = Item & { km?: number; n?: number; color?: string } // n e color: numero e colore sulla mappa, se non sono quelli della pagina

const on = (d: { n: number }, places: Item[]) => places.filter((p) => dayNum(p.day) === d.n)
/* Le tappe di un giorno, nell'ordine dell'elenco Luoghi. Le chicche sono deviazioni facoltative e restano a parte. */
export const stopsOf = (d: { n: number }, places: Item[]): Stop[] => on(d, places).filter((p) => !p.gem)
export const gemsOf = (d: { n: number }, places: Item[]): Stop[] => on(d, places).filter((p) => p.gem)
export const nextStop = (stops: Stop[]) => stops.find((s) => !s.seen)

/* Il punto di cui guardare il meteo: la prossima tappa, o la prima che ha una posizione. */
export const skyOf = (stops: Stop[]) => [nextStop(stops), ...stops].map((s) => s && point(s)).find(Boolean) || null

/* Sotto questo nome DayMap segna le tessere viste aprendo la mappa di quei punti, e Pronti controlla che ci siano ancora. */
export const mapKey = (spots: Item[]) => 'mappa:' + spots.map(point).filter(Boolean).join(';')

/* Foto di una voce: quella del gruppo ("foto:percorso") o quella del sito ("img/file.jpg"). Si disegna con ui/Img. */
export const coverOf = (col: string, i: Item, photos: Photo[] = []) => {
  const p = col !== 'costs' && photos.find((x) => x.col === col && x.item === i.id)
  return p ? 'foto:' + p.path : /^img\/[\w.-]+$/.test(String(i.img || '')) ? String(i.img) : undefined
}
/* "Giorno 4" è il quarto dell'elenco, qualunque data abbia. */
export const plan = (days: Item[], places: Item[], photos: Photo[] = []): Day[] => days.map((d, i) => {
  const n = i + 1, cover = [coverOf('days', d, photos), ...[...stopsOf({ n }, places), ...gemsOf({ n }, places)].map((p) => coverOf('places', p, photos))].find(Boolean)
  return { ...d, n, color: DAY_COLORS[i % DAY_COLORS.length]!, cover }
})
/* I luoghi nominati nelle tappe di una variante: nome uguale, poi che inizia così, poi che lo contiene. */
export const variantStops = (v: Item, places: Item[]): Item[] => lines(v.stops).map(fold).map((f) => places.find((p) => fold(p.name) === f) ?? places.find((p) => fold(p.name).startsWith(f)) ?? places.find((p) => f.length > 3 && fold(p.name).includes(f))).filter((p) => p !== undefined).filter(point)
/* Google Maps accetta al massimo nove tappe tra partenza e arrivo. */
export const mapsRoute = (pts: [number, number][]) => (pts.length < 2 ? '' : `https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=${pts[0]}&destination=${pts.at(-1)}` + (pts.length > 2 ? '&waypoints=' + pts.slice(1, -1).slice(0, 9).join('%7C') : ''))
