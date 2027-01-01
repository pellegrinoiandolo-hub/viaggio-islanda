import type { Item, Photo } from './types'
import { dayNum } from './util'

export const DAY_COLORS = ['#7a2f2a', '#6b4a17', '#3c4650', '#1f4a33', '#2a3350', '#1b5c74', '#5a2f5c', '#4d4a1c']
export type Day = Item & { n: number; color: string; cover?: string }
export type Stop = Item & { km?: number }

const on = (d: { n: number }, places: Item[]) => places.filter((p) => dayNum(p.day) === d.n)
/* Le tappe di un giorno, nell'ordine dell'elenco Luoghi. Le chicche sono deviazioni facoltative e restano a parte. */
export const stopsOf = (d: { n: number }, places: Item[]): Stop[] => on(d, places).filter((p) => !p.gem)
export const gemsOf = (d: { n: number }, places: Item[]): Stop[] => on(d, places).filter((p) => p.gem)
export const nextStop = (stops: Stop[]) => stops.find((s) => !s.seen)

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
