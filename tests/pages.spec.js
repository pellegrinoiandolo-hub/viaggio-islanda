/* Every page: opens without errors, stays inside the screen, passes the accessibility rules. */
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './site.js'

const PAGES = { '/': 'Viaggio di prova', '/itinerario': 'Itinerario', '/luoghi': 'Luoghi', '/mappa': 'Mappa', '/aurora': 'Aurora boreale', '/strade': 'Strade', '/pronti': 'Pronti a partire', '/varianti': 'Varianti', '/escursioni': 'Escursioni', '/alloggi': 'Alloggi', '/prenotazioni': 'Da prenotare', '/spese': 'Spese', '/bagaglio': 'Bagaglio', '/acquisti': 'Da comprare', '/diario': 'Diario', '/foto': 'Foto', '/guida': 'Guida pratica', '/contatti': 'Contatti', '/idee': 'Idee', '/impostazioni': 'Impostazioni', '/altro': 'Altro' }
const SCREENS = { 'computer, chiaro': { viewport: { width: 1440, height: 900 }, colorScheme: 'light' }, 'telefono, scuro': { viewport: { width: 375, height: 800 }, isMobile: true, hasTouch: true, colorScheme: 'dark' } }

const check = async (page) => {
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)))
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'la pagina esce dai bordi').toBeLessThanOrEqual(0)
  // map pins may be close to each other: the same places are in the lists
  const { violations } = await new AxeBuilder({ page }).exclude('.leaflet-marker-pane').analyze()
  expect(violations.map((v) => v.id + ': ' + v.nodes.map((n) => n.target.join(' ')).join(', '))).toEqual([])
}

for (const [name, screen] of Object.entries(SCREENS)) test.describe(name, () => {
  test.use(screen)
  for (const [path, title] of Object.entries(PAGES)) test(path, async ({ page, server }) => {
    server.state.items.push({ col: 'costs', id: 'x', o: 1, data: { desc: 'Cena', amount: 90, cur: 'EUR', payer: 'Anna', cat: 'Cibo', date: '2031-08-01' } })
    server.state.photos = [{ id: 'f1', path: 'x/a.jpg', col: 'days', item: 'days1', label: 'Giorno', by: 'Anna', cap: 'Prova', day: '2031-08-01' }]
    await page.goto(path, { waitUntil: 'networkidle' })
    await expect(page.locator('h1')).toHaveText(title)
    await check(page)
  })
  test('finestra di modifica', async ({ page }) => {
    await page.goto('/idee'); await page.locator('.tools .btn-quiet').first().click()
    await expect(page.locator('.sheet')).toBeVisible(); await check(page)
  })
  test.describe('ingresso', () => {
    test.use({ inside: false })
    test('schermata', async ({ page }) => { await page.goto('/'); await expect(page.locator('.gate-card')).toBeVisible(); await check(page) })
  })
})
