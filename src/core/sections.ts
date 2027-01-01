import { collect } from './collect'
import type { Section, Space, Trip } from './types'

/* Tutte quelle nel codice: src/sections/<nome> e, per quelle di un solo luogo, src/packs/<luogo>/<nome>. */
export const coded = collect({ ...import.meta.glob<{ default: Section }>('../sections/*/index.{ts,tsx}', { eager: true }), ...import.meta.glob<{ default: Section }>('../packs/*/*/index.{ts,tsx}', { eager: true }) })
/* Le sezioni di un viaggio: quelle di tutti e le speciali che ha attivato. */
export const sectionsOf = (trip: Trip): Section[] => coded.filter((s) => !s.special || trip.extra?.includes(s.id))
export const inSpace = (list: Section[], s: Space) => list.filter((x) => x.space === s)
