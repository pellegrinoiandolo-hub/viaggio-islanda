import type { ComponentType } from 'react'
import type { IconName } from '../ui/icons'

export type Item = { id: string; o: number; [field: string]: unknown }
export type Vote = { col: string; item: string; member: string }
export type Photo = { id: string; path: string; col: string; item: string; label: string; by: string; cap: string; day: string | null }
export type Row = { col: string; id: string; o: number; data: Record<string, unknown> }
export type Box = { items: Row[]; votes: Vote[]; photos: Photo[] }
export type Trip = { id: string; name: string; start?: string; end?: string; members: string[]; pack?: string; archived?: boolean }

export type Space = 'oggi' | 'viaggio' | 'prepara' | 'gruppo' | 'guida'
/* `form`: si vede solo nel modulo. `list`: una riga, un punto. `fold`: testo lungo da aprire. */
export type FieldDef = { k: string; label: string; type: 'text' | 'area' | 'date' | 'time' | 'num' | 'url' | 'check' | 'select'; options?: string[]; min?: number; max?: number; form?: true; list?: true; fold?: true }
/* Una cartella in src/sections con una di queste come `default` è una sezione: menu, elenco, scheda e modulo arrivano da soli. */
export type Section = {
  id: string // anche la colonna `col` nel database
  space: Space
  title: string
  one?: string // "luogo": per Aggiungi luogo
  icon?: IconName
  path: string
  order?: number
  fields: FieldDef[]
  votes?: true
  label(i: Item): string
  sub?(i: Item): string
  page?: ComponentType // senza, usa l'elenco standard
}
