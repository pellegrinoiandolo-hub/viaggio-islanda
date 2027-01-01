import type { Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { expect, ISL, LONG, test } from './site'

const PAGES = ['oggi', 'viaggio?g=2', 'viaggio?g=2&vista=mappa', 'luoghi', 'luoghi/places2', 'luoghi/places5', 'varianti/variants1', 'escursioni/hikes1', 'prenotazioni', 'prenotazioni/tasks3', 'alloggi', 'alloggi/stays1', 'bagaglio', 'acquisti', 'spese', 'spese/costs2', 'foto', 'diario?g=1', 'idee', 'idee/ideas1', 'boh']
const look = (page: Page) => new AxeBuilder({ page: page as any }).analyze().then((r) => r.violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`))
const still = (page: Page) => page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)))
for (const theme of ['light', 'dark'] as const) for (const w of [320, 390, 820, 1280]) test.describe(`${theme}, ${w} px`, () => {
  test.beforeEach(async ({ page, server }) => {
    server.trips[ISL]!.items[0]!.data.name = LONG
    server.trips[ISL]!.photos.push(...[0, 1].map((i) => ({ id: 'f' + i, path: `cartella/${i}.jpg`, col: i ? 'costs' : 'days', item: i ? 'costs2' : 'days1', label: LONG, by: 'Anna', cap: '', day: '2031-08-01' })))
    await page.setViewportSize({ width: w, height: 800 })
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
  })
  for (const part of [0, 1, 2, 3]) test(`ogni pagina si legge e non esce di lato, parte ${part + 1}`, async ({ page }) => {
    for (const p of PAGES.filter((_, i) => i % 4 === part)) {
      await page.goto(`/${ISL}/${p}`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      if (p.includes('mappa')) await expect(page.locator('.pin')).toHaveCount(4)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), p).toBeLessThanOrEqual(0)
      expect.soft(await look(page), p).toEqual([])
    }
  })
  test('finestre: foto e modulo', async ({ page }) => {
    await page.goto(`/${ISL}/foto`); await page.getByRole('button', { name: /^Apri la foto/ }).click()
    await expect(page.getByRole('dialog')).toBeVisible(); await still(page); expect(await look(page)).toEqual([])
    await page.goto(`/${ISL}/spese/costs2`); await page.getByRole('button', { name: 'Modifica', exact: true }).click()
    await expect(page.getByRole('dialog')).toBeVisible(); await still(page); expect(await look(page)).toEqual([])
  })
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
