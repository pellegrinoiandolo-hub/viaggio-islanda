import type { ComponentType } from 'react'
import type { IconName } from '../ui/icons'

export type Item = { id: string; o: number; [field: string]: unknown }
export type Vote = { col: string; item: string; member: string }
export type Photo = { id: string; path: string; col: string; item: string; label: string; by: string; cap: string; day: string | null }
export type Row = { col: string; id: string; o: number; data: Record<string, unknown> }
export type Box = { items: Row[]; votes: Vote[]; photos: Photo[] }
export type Trip = { id: string; name: string; start?: string; end?: string; members: string[]; budget?: number; rate?: number; currency?: string; pack?: string; archived?: boolean }

export type Space = 'oggi' | 'viaggio' | 'prepara' | 'gruppo' | 'guida'
/* `member`: un partecipante. `memall`: un partecipante o "Tutti". `memset`: più partecipanti, uno per riga; vuoto = tutti. `cur`: euro o la valuta del viaggio.
   `form`: si vede solo nel modulo. `list`: una riga, un punto. `fold`: testo lungo da aprire. */
export type FieldDef = { k: string; label: string; type: 'text' | 'area' | 'date' | 'time' | 'num' | 'url' | 'check' | 'select' | 'member' | 'memall' | 'memset' | 'cur'; options?: string[]; min?: number; max?: number; form?: true; list?: true; fold?: true }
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
  rows?: true // righe invece di tessere, con la spunta se c'è il campo `done`; la scheda non ha la foto grande
  group?: string // il campo che divide l'elenco: nell'ordine delle sue `options`, le date dalla più recente
  who?: string // il campo del filtro per persona
  start?(me: string): Record<string, unknown> // valori di una voce nuova
  photos?: string // il tasto per aggiungere foto a una voce
  More?: ComponentType<{ i: Item }> // in fondo alla scheda
  Head?: ComponentType // riepilogo sopra l'elenco
  label(i: Item): string
  sub?(i: Item): string
  tail?(i: Item): string // a destra nella riga
  link?(i: Item, col: (c: string) => Item[]): string // dove si apre una voce, se non ha una scheda
  page?: ComponentType // senza, usa l'elenco standard
}
