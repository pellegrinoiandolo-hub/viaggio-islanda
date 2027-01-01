import { expect, test } from '@playwright/test'
import { gemsOf, nextStop, plan, stopsOf } from '../src/core/plan'
import { phase } from '../src/core/time'
import type { Item, Photo } from '../src/core/types'
import { point } from '../src/core/util'

const days = [{ id: 'a', o: 1, date: '2031-08-02' }, { id: 'b', o: 2, date: '2031-08-01' }, { id: 'c', o: 3 }] as Item[]
const places = [
  { id: 'p1', o: 1, name: 'Uno', day: 'Giorno 1', img: '' }, { id: 'p2', o: 2, name: 'Due', day: '1', img: 'img/p02.jpg' }, { id: 'p3', o: 3, name: 'Tre' },
  { id: 'p4', o: 4, name: 'Chicca', day: 'Giorno 2', gem: true, img: 'img/p04.jpg' }, { id: 'p5', o: 5, name: 'Undici', day: 'Giorno 11' }] as Item[]
const names = (l: Item[]) => l.map((x) => x.name)

test('tappe: stesso giorno scritto in due modi, senza giorno fuori, chicche a parte', () => {
  const [a, b, c] = plan(days, places)
  expect(names(stopsOf(a!, places))).toEqual(['Uno', 'Due'])
  expect(names(stopsOf(b!, places))).toEqual([]); expect(names(gemsOf(b!, places))).toEqual(['Chicca'])
  expect(stopsOf(c!, places)).toEqual([])
})
test('copertina: foto del gruppo, poi il primo luogo con una foto, poi niente', () => {
  const ph = [{ path: 'x/1.jpg', col: 'days', item: 'a' }] as Photo[]
  expect(plan(days, places).map((d) => d.cover)).toEqual(['img/p02.jpg', 'img/p04.jpg', undefined])
  expect(plan(days, places, ph)[0]!.cover).toBe('foto:x/1.jpg')
})
test('numero e colore di ogni giorno, oltre gli otto colori si ricomincia', () => {
  const p = plan(Array.from({ length: 9 }, (_, i) => ({ id: 'd' + i, o: i })), [])
  expect(p.map((d) => d.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
  expect(p[8]!.color).toBe(p[0]!.color); expect(new Set(p.slice(0, 8).map((d) => d.color)).size).toBe(8)
})
test('la prossima tappa è la prima non vista', () => {
  const s = (seen: boolean[]) => nextStop(seen.map((x, i) => ({ id: 's' + i, o: i, seen: x })))?.id
  expect([s([false, false]), s([true, false]), s([false, true]), s([true, true]), s([])]).toEqual(['s0', 's1', 's0', undefined, undefined])
})
test('fase del viaggio, con date nel viaggio, solo nei giorni, o assenti', () => {
  const t = { id: 't', name: 'T', members: [], start: '2031-08-01', end: '2031-08-03' }, no = { id: 't', name: 'T', members: [] }
  expect(['2031-07-31', '2031-08-01', '2031-08-03', '2031-08-04'].map((d) => phase(t, [], d))).toEqual(['before', 'during', 'during', 'after'])
  expect(['2031-07-31', '2031-08-01', '2031-08-02', '2031-08-03'].map((d) => phase(no, days, d))).toEqual(['before', 'during', 'during', 'after'])
  expect(phase(no, [], '2031-08-01')).toBe('undated')
})
test('coordinate mancanti, vuote o scritte come testo', () => {
  expect([{}, { lat: '', lon: '' }, { lat: null, lon: 3 }, { lat: 'x', lon: 1 }, { lat: '64.1', lon: -21 }].map(point)).toEqual([null, null, null, null, [64.1, -21]])
})
