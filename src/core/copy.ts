import type { Box, Row } from './types'
import { str, uid } from './util'

/* Cosa portare in un altro viaggio. Giorni, luoghi, spese, foto e voti restano dove sono. */
export type Pick = { cols: string[]; made: { id: string; items: boolean }[] }
export const COPY: [col: string, name: string][] = [['pack', 'Bagaglio, senza spunte'], ['guide', 'Consigli'], ['contacts', 'Contatti']]
const clean = (r: Row, col = r.col): Row => { const { done, seen, day, ...data } = r.data; return { ...r, col, data } }
/* Le sezioni del gruppo prendono un nome interno nuovo: copiate due volte, non si scrivono sopra. */
export const copyRows = ({ items }: Box, { cols, made }: Pick): Row[] => [
  ...items.filter((r) => cols.includes(r.col)).map((r) => clean(r)),
  ...made.flatMap(({ id, items: all }) => { const s = items.find((r) => r.col === 'sections' && r.id === id), to = uid()
    return s ? [{ ...clean(s), id: to }, ...(all ? items.filter((r) => r.col === 'x-' + id).map((r) => clean(r, 'x-' + to)) : [])] : [] }),
]
export const madeIn = ({ items }: Box) => items.filter((r) => r.col === 'sections' && str(r.data.title) && !r.data.archived).map((r) => ({ id: r.id, title: str(r.data.title), n: items.filter((x) => x.col === 'x-' + r.id).length }))
