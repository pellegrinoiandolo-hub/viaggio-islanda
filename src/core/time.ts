import type { Item, Trip } from './types'
import { isDate } from './util'

export type Phase = 'before' | 'during' | 'after' | 'undated'
export function span(trip: Trip, days: Item[]) {
  const ds = days.map((d) => d.date).filter(isDate).sort()
  return { start: trip.start ?? ds[0], end: trip.end ?? ds.at(-1) ?? trip.start }
}
/* `now` è una data AAAA-MM-GG, quella del telefono. */
export function phase(trip: Trip, days: Item[], now: string): Phase {
  const { start, end } = span(trip, days)
  return !start || !end ? 'undated' : now < start ? 'before' : now > end ? 'after' : 'during'
}
export const daysTo = (date: string, now: string) => Math.round((+new Date(date + 'T12:00') - +new Date(now + 'T12:00')) / 864e5)
