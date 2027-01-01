import type { Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { expect, ISL, LONG, test } from './site'

const PAGES = ['oggi', 'viaggio?g=2', 'viaggio?g=2&vista=mappa', 'luoghi', 'luoghi/places2', 'luoghi/places5', 'varianti/variants1', 'escursioni/hikes1', 'prenotazioni', 'prenotazioni/tasks3', 'alloggi', 'alloggi/stays1', 'bagaglio', 'acquisti', 'pronti', 'spese', 'spese/costs2', 'foto', 'diario?g=1', 'idee', 'idee/ideas1', 'consigli', 'consigli/guide1', 'contatti', 'contatti/contacts1', 'strade', 'aurora', 'mappa', 'x-terme', 'x-terme/v1', 'x-vecchia', 'boh']
const look = (page: Page) => new AxeBuilder({ page: page as any }).analyze().then((r) => r.violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`))
const still = (page: Page) => page.evaluate(async () => { // il cambio di tema fa partire le dissolvenze al disegno successivo
  for (const _ of [1, 2]) await new Promise(requestAnimationFrame)
  await Promise.allSettled(document.getAnimations().map((a) => a.finished))
})
/* Una sola apertura, poi due temi per quattro larghezze. */
const everywhere = async (page: Page, ready?: () => Promise<unknown>) => {
  for (const colorScheme of ['light', 'dark'] as const) for (const w of [320, 390, 820, 1280]) {
    await page.setViewportSize({ width: w, height: 800 }); await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await ready?.(); await still(page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${w} px`).toBeLessThanOrEqual(0)
    expect.soft(await look(page), `${w} px, ${colorScheme}`).toEqual([])
  }
}
test.describe('si legge e non esce di lato', () => {
  test.beforeEach(({ server }) => {
    server.trips[ISL]!.items[0]!.data.name = LONG
    server.trips[ISL]!.items.push({ col: 'sections', id: 'terme', o: 1, data: { title: LONG, icon: 'waves', space: 'guida', has: 'photo\nplace\nvotes\nprice\nnotes' } }, { col: 'x-terme', id: 'v1', o: 1, data: { name: LONG, price: 'circa 30 €', lat: 64.2, lon: -20.5, notes: LONG } }, { col: 'sections', id: 'vecchia', o: 2, data: { title: LONG, archived: true } })
    server.trips[ISL]!.photos.push(...[0, 1].map((i) => ({ id: 'f' + i, path: `cartella/${i}.jpg`, col: i ? 'costs' : 'days', item: i ? 'costs2' : 'days1', label: LONG, by: 'Anna', cap: '', day: '2031-08-01' })))
  })
  for (const p of PAGES) test(p, async ({ page }) => {
    await page.goto(`/${ISL}/${p}`)
    await everywhere(page, async () => { await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); if (p.includes('mappa')) await expect(page.locator('.pin:not(.small)')).toHaveCount(p === 'mappa' ? 4 : 3) })
  })
  const open = async (page: Page, p: string) => { await page.goto(`/${ISL}/${p}`); await expect(page.getByRole('heading', { level: 1 })).toBeVisible() }
  test('finestra: cerca', async ({ page }) => { await open(page, 'luoghi'); await page.keyboard.press('/'); await page.getByRole('searchbox').fill('citta'); await everywhere(page) })
  for (const w of ['Nuovo viaggio', 'Sezioni']) test('finestra: ' + w, async ({ page }) => { await open(page, 'luoghi'); await page.locator('.trip').filter({ visible: true }).click(); await page.getByText(w, { exact: true }).click(); if (w === 'Sezioni') await page.getByRole('button', { name: 'Crea una sezione' }).click(); await everywhere(page) })
  test('finestra: aggiungi', async ({ page }) => { await open(page, 'luoghi'); await page.getByRole('button', { name: 'Aggiungi', exact: true }).filter({ visible: true }).click(); await everywhere(page) })
  test('finestra: foto', async ({ page }) => { await open(page, 'foto'); await page.getByRole('button', { name: /^Apri la foto/ }).click(); await everywhere(page) })
  test('finestra: modulo', async ({ page }) => { await open(page, 'spese/costs2'); await page.getByRole('button', { name: 'Modifica', exact: true }).click(); await everywhere(page) })
  test('finestra: viaggi e impostazioni', async ({ page }) => { await open(page, 'idee'); await page.locator('.trip').filter({ visible: true }).click(); await page.getByText('Dati del viaggio').click(); await everywhere(page) })
})
test.describe('durante il viaggio', () => {
  test.use({ at: '2031-08-02T08:00:00Z' })
  test('Oggi si legge nei due temi', async ({ page }) => {
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' }); await page.goto(`/${ISL}/oggi`)
      await expect(page.getByText('Pioggia debole')).toBeVisible()
      expect((await new AxeBuilder({ page: page as any }).analyze()).violations.map((v) => v.id + ' ' + v.nodes[0]!.target)).toEqual([])
    }
  })
})
test.describe('ingresso', () => {
  test.use({ inside: false })
  test('si legge', async ({ page }) => { await page.goto('/'); await expect(page.getByRole('button', { name: 'Entra' })).toBeVisible(); expect((await new AxeBuilder({ page: page as any }).analyze()).violations.map((v) => v.id + ' ' + v.nodes[0]!.target)).toEqual([]) })
})
