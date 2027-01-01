import type { Section } from './types'

export const byOrder = (a: Section, b: Section) => (a.order ?? 99) - (b.order ?? 99) || a.title.localeCompare(b.title)
/* Ordina le sezioni trovate nelle cartelle: prima quelle con `order`, poi le altre per titolo. */
export function collect(found: Record<string, { default: Section }>) {
  const all = Object.values(found).map((m) => m.default).sort(byOrder)
  for (const k of ['id', 'path'] as const) {
    const twice = all.find((s, i) => all.findIndex((x) => x[k] === s[k]) !== i)
    if (twice) throw new Error(`Due sezioni con lo stesso ${k}: ${twice[k]}`)
  }
  return all
}
