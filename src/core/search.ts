import type { Item, Section } from './types'
import { fold, lines } from './util'

const AREA = /^(text|area|select|member|memall|memset|tel|mail)$/, HIDE = /^(img|credit)$/
export type Hit = { s: Section; i: Item; where: string }
/* Cerca tutte le parole in tutte le voci. `where`: la riga trovata, se non è nel nome. */
export function search(q: string, sections: Section[], col: (c: string) => Item[]): Hit[] {
  const all = fold(q), words = all.split(/\s+/).filter(Boolean)
  if (all.length < 2) return []
  return sections.flatMap((s) => col(s.id).flatMap((i) => {
    const name = fold(s.label(i)), rows = s.fields.filter((f) => AREA.test(f.type) && !HIDE.test(f.k)).flatMap((f) => lines(i[f.k])), text = [name, ...rows.map(fold)].join('\n')
    if (!words.every((w) => text.includes(w))) return []
    const rank = name.startsWith(all) ? 0 : words.every((w) => name.includes(w)) ? 1 : 2, row = rank < 2 ? '' : rows.find((r) => words.some((w) => fold(r).includes(w) && !name.includes(w))) || ''
    const at = Math.max(0, ...words.map((w) => fold(row).indexOf(w))), from = at > 60 ? at - 40 : 0
    return [{ s, i, rank, where: (from ? '…' : '') + row.slice(from, from + 120) + (row.length > from + 120 ? '…' : '') }]
  })).sort((a, b) => a.rank - b.rank).map(({ rank, ...hit }) => hit)
}
