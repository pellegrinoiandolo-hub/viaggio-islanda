import type { Item, Trip } from './types'
import { eur, lines, money, str } from './util'

type Group = Pick<Trip, 'members' | 'rate' | 'currency'>
const num = (v: unknown) => { const n = Number(str(v).replace(',', '.')); return Number.isFinite(n) ? n : 0 }
const known = (c: Item) => str(c.amount) !== '' && Number.isFinite(Number(str(c.amount).replace(',', '.')))
/* In euro; null se la valuta non è quella del viaggio o manca il cambio. */
export const inEur = (c: Item, { rate, currency }: Group): number | null => (!str(c.cur) || c.cur === 'EUR' ? num(c.amount) : c.cur === currency && rate ? num(c.amount) / rate : null)
/* Com'è stata pagata: "12,50 €" o "3000 ISK". */
export const price = (c: Item) => (!known(c) ? 'senza importo' : !str(c.cur) || c.cur === 'EUR' ? eur(num(c.amount)) : money(num(c.amount)) + ' ' + str(c.cur))

/* Totale, saldi e pagamenti che li pareggiano. `odd`: spese fuori dai saldi perché l'importo, chi ha pagato, chi divide o la valuta non si riconosce:
   dividerle lo stesso darebbe a qualcuno un conto sbagliato senza dirlo. */
export function settle(costs: Item[], trip: Group) {
  const { members } = trip, paid: Record<string, number> = Object.fromEntries(members.map((m) => [m, 0])), owed = { ...paid }, odd: Item[] = []
  let tot = 0
  for (const c of costs) {
    const v = inEur(c, trip), named = lines(c.split), who = named.length ? named : members
    tot += v ?? 0
    if (known(c) && v === 0) continue
    if (!known(c) || v === null || !members.includes(str(c.payer)) || !who.every((m) => members.includes(m))) { odd.push(c); continue }
    paid[str(c.payer)]! += v
    for (const m of who) owed[m]! += v / who.length
  }
  const bal = members.map((m): [string, number] => [m, paid[m]! - owed[m]!])
  const deb = bal.filter((b) => b[1] < -0.5).map(([m, v]): [string, number] => [m, -v]).sort((a, b) => b[1] - a[1]), cre = bal.filter((b) => b[1] > 0.5).map(([m, v]): [string, number] => [m, v]).sort((a, b) => b[1] - a[1])
  const moves: [string, string, number][] = []
  for (let i = 0, j = 0; i < deb.length && j < cre.length;) {
    const d = deb[i]!, c = cre[j]!, x = Math.min(d[1], c[1])
    moves.push([d[0], c[0], x]); d[1] -= x; c[1] -= x
    if (d[1] < 0.5) i++
    if (c[1] < 0.5) j++
  }
  return { tot, paid, owed, bal, moves, odd }
}
export const moveText = ([a, b, x]: [string, string, number]) => `${a} dà ${eur(x)} ${/^a/i.test(b) ? 'ad' : 'a'} ${b}`
