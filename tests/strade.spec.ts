import type { Page } from '@playwright/test'
import { roadState } from '../src/packs/islanda/roads/data'
import { expect, ISL, test } from './site'

test('stato di una strada: un codice mai visto non è mai «Libera»', () => {
  const r = (code: string | null, en = '', extra: string | null = null, notes: string[] = []) => roadState({ name: '', code, en, extra, notes })
  expect(r('GREIDFAERT', 'Easily passable')).toEqual({ text: 'Libera', level: 0 })
  expect(r('GREIDFAERT', 'Easily passable', null, ['Road works'])).toEqual({ text: 'Libera, Road works', level: 1 })
  expect(r('GREIDFAERT', 'Easily passable', 'ALLUR_AKSTUR_BANN')).toEqual({ text: 'Chiusa', level: 2 })
  expect(r('OFAERT_VEDUR', 'Impassable due to weather')).toEqual({ text: 'Impraticabile per maltempo', level: 2 })
  expect(r('NUOVO', 'Closed for traffic').level).toBe(2)
  expect(r('NUOVO', 'Mountain vehicles only')).toEqual({ text: 'Mountain vehicles only', level: 1 })
  expect(r('NUOVO')).toEqual({ text: 'Stato da verificare', level: 1 })
  expect(r(null)).toEqual({ text: 'Nessuna informazione', level: null }); expect(roadState(undefined).level).toBeNull()
})
const row = (page: Page, n: string) => page.getByRole('main').getByRole('listitem').filter({ hasText: n })
test.describe('la sera prima', () => {
  test.use({ at: '2031-08-01T20:00:00Z' })
  test('chiuse, da controllare, libere, ricerca; poi i dati vecchi senza rete', async ({ page, server }) => {
    await page.goto('/strade'); await expect(page).toHaveURL(`/${ISL}/strade`)
    await expect(row(page, 'Ultimo tratto per Landmannalaugar')).toContainText('Impraticabile')
    await expect(row(page, 'Dyrhólaey').first()).toContainText('Chiusa'); await expect(row(page, 'Reynisfjara')).toContainText('Nessuna informazione')
    await expect(row(page, 'Sigalda')).toContainText('Mountain vehicles only')
    await expect(row(page, 'Hrauneyjar')).toBeHidden(); await page.getByText('1 tratto libero').click(); await expect(row(page, 'Hrauneyjar')).toContainText('Libera')
    await expect(page.getByRole('status').filter({ hasText: 'Aggiornato' })).toContainText('venerdì 1 agosto')
    await page.getByRole('searchbox').fill('blafell'); await expect(row(page, 'Kjalvegur')).toContainText('Ghiaccio, neve spostata dal vento')
    await page.getByRole('searchbox').fill('zzz'); await expect(page.getByText('Nessuna strada trovata')).toBeVisible()
    server.down = true; await page.clock.setFixedTime(new Date('2031-08-02T07:00:00Z')); await page.reload()
    await expect(page.getByRole('status').filter({ hasText: 'Dati non aggiornati' })).toContainText(/venerdì 1 agosto.*1777/)
    await expect(row(page, 'Ultimo tratto per Landmannalaugar')).toContainText('Impraticabile')
  })
  test('una risposta vuota non cancella i dati salvati', async ({ page, server }) => {
    await page.goto(`/${ISL}/strade`); await expect(row(page, 'Ultimo tratto per Landmannalaugar')).toContainText('Impraticabile')
    server.roads = []; await page.clock.setFixedTime(new Date('2031-08-01T20:30:00Z')); await page.reload()
    await expect(row(page, 'Ultimo tratto per Landmannalaugar')).toContainText('Impraticabile')
  })
})
test('mai visti e senza rete: dice chi chiamare', async ({ page, server }) => {
  await page.goto(`/${ISL}/oggi`); await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  server.down = true; await page.goto(`/${ISL}/strade`)
  await expect(page.getByRole('main')).toContainText('Stato delle strade non disponibile')
  await expect(page.getByRole('link', { name: 'Chiama il 1777' })).toHaveAttribute('href', 'tel:1777')
})
test('un avviso mai visto non è mai «Libera» e basta', () => {
  expect(roadState({ name: 'X', code: 'GREIDFAERT', en: 'Easily passable', extra: 'NUOVO_DIVIETO', notes: [] })).toEqual({ text: 'Libera, avviso da verificare', level: 1 })
})
test('stati veri: senza notizie resta senza notizie, e i due più rari sono in italiano', () => {
  const r = (code: string, extra: string | null = null) => roadState({ name: 'X', code, en: 'Something', extra, notes: [] })
  expect(r('OTHEKKT', 'OTHEKKT')).toEqual({ text: 'Nessuna informazione', level: null }); expect(r('FLUGHALT')).toEqual({ text: 'Ghiaccio molto scivoloso', level: 1 }); expect(r('THUNGFAERT')).toEqual({ text: 'Neve alta, guida molto difficile', level: 1 })
})
