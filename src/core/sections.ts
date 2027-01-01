import { collect } from './collect'
import { fromItem } from './made'
import type { Item, Section, Space, Trip } from './types'
import { str } from './util'

/* Tutte quelle nel codice: src/sections/<nome> e, per quelle di un solo luogo, src/packs/<luogo>/<nome>. */
export const coded = collect({ ...import.meta.glob<{ default: Section }>('../sections/*/index.{ts,tsx}', { eager: true }), ...import.meta.glob<{ default: Section }>('../packs/*/*/index.{ts,tsx}', { eager: true }) })
/* Le sezioni di un viaggio: quelle di tutti, le speciali che ha attivato e quelle create dal gruppo. */
export const sectionsOf = (trip: Trip, made: Item[]): Section[] => [...coded.filter((s) => !s.special || trip.extra?.includes(s.id)), ...made.filter((i) => str(i.title) && !i.archived).map(fromItem)]
/* Quelle da proporre a un viaggio: le strade d'Islanda solo in Islanda. */
export const specials = (pack = '') => coded.filter((s) => s.special === true || (s.special && s.special === pack))
export const inSpace = (list: Section[], s: Space) => list.filter((x) => x.space === s)
