import type { Page } from '@playwright/test'
import { expect, ISL, lisbon, test, tilesOn } from './site'

const map = (page: Page) => page.getByRole('region', { name: 'Mappa del viaggio' }), pick = (page: Page) => page.getByLabel('Percorso')
const layer = (page: Page, name: string) => page.getByRole('group', { name: 'Cosa mostrare' }).getByRole('button', { name })
test('tutti i giorni: numero e colore del giorno, punti in più da accendere, ricordati', async ({ page }) => {
  await page.goto('/mappa'); await expect(page).toHaveURL(`/${ISL}/mappa`)
  await expect(map(page).locator('.pin:not(.small)')).toHaveText(['1', '2', '2', '2'])
  await expect(map(page).locator('.pin:not(.small)').nth(1)).toHaveCSS('background-color', 'rgb(107, 74, 23)')
  await expect(map(page).getByRole('button', { name: 'Canyon segreto' })).toBeVisible(); await expect(map(page).getByRole('button', { name: 'Lontano' })).toBeVisible(); await expect(map(page).getByRole('button', { name: 'Sentiero' })).toBeVisible()
  await expect(layer(page, 'Chicche')).toHaveAttribute('aria-pressed', 'true'); await layer(page, 'Chicche').click(); await expect(map(page).getByRole('button', { name: 'Canyon segreto' })).toHaveCount(0)
  await expect(layer(page, 'Benzina')).toHaveAttribute('aria-pressed', 'false'); await layer(page, 'Benzina').click(); await expect(map(page).locator('canvas')).toHaveCount(1); await page.waitForTimeout(200) // il telefono scrive in pochi millesimi: ricaricare prima non è un gesto umano
  await page.reload()
  await expect(layer(page, 'Chicche')).toHaveAttribute('aria-pressed', 'false'); await expect(layer(page, 'Benzina')).toHaveAttribute('aria-pressed', 'true'); await expect(map(page).getByText('OpenStreetMap')).toBeVisible()
  await map(page).getByRole('button', { name: 'Sentiero' }).click(); await expect(page).toHaveURL(`/${ISL}/escursioni/hikes1`)
})
test('un giorno o una variante: solo quel percorso, e il collegamento per aprirlo', async ({ page }) => {
  await page.goto('/mappa?g=2'); await expect(map(page).locator('.pin:not(.small)')).toHaveText(['1', '2', '3']); await expect(pick(page)).toHaveValue('g2')
  await expect(map(page).locator('path[stroke="#6b4a17"]')).not.toHaveCount(0)
  await pick(page).selectOption({ label: 'Variante: Giro corto' }); await expect(page).toHaveURL(/mappa\?v=variants1$/); await expect(map(page).locator('.pin:not(.small)')).toHaveText(['1', '2'])
  await page.getByRole('link', { name: 'Apri la variante' }).click(); await expect(page).toHaveURL(`/${ISL}/varianti/variants1`)
  await page.goto(`/${ISL}/mappa`); await pick(page).selectOption('g2'); await page.getByRole('link', { name: 'Apri il giorno' }).click(); await expect(page).toHaveURL(`/${ISL}/viaggio?g=2`)
  await page.goto(`/${ISL}/mappa?g=99&v=boh`); await expect(map(page).locator('.pin:not(.small)')).toHaveText(['1', '2', '2', '2'])
})
test('un servizio dice nome e orari', async ({ page, server }) => {
  const at = (i: number, lat: number) => Object.assign(server.trips[ISL]!.items.find((x) => x.id === 'places' + i)!.data, { lat, lon: -20.40169, day: 'Giorno 3' })
  at(1, 63.80483); at(2, 63.86483) // in mezzo c'è un distributore
  await page.goto(`/${ISL}/mappa?g=3`); await layer(page, 'Benzina').click(); await expect(map(page).locator('canvas')).toHaveCount(1); await page.waitForTimeout(400)
  await map(page).click(); await expect(map(page).locator('.leaflet-popup')).toContainText('Olís'); await expect(map(page).locator('.leaflet-popup')).toContainText('Distributore, lun-dom 08:00-23:00')
})
test('senza rete restano punti, costa e servizi', async ({ page, context, server }) => {
  await page.goto(`/${ISL}/mappa`); await expect(map(page).locator('.pin').first()).toBeVisible(); await page.evaluate(() => navigator.serviceWorker.ready.then(() => navigator.serviceWorker.controller || new Promise((z) => navigator.serviceWorker.addEventListener('controllerchange', z, { once: true }))))
  server.down = true; server.noRoad = true; await context.setOffline(true); await page.reload()
  await expect(map(page).locator('.pin:not(.small)')).toHaveCount(4); await expect(map(page).locator('.leaflet-coast-pane path')).toHaveCount(1)
  await layer(page, 'Bagni').click(); await expect(map(page).locator('canvas')).toHaveCount(1)
})
test('altrove niente servizi islandesi; senza posizioni lo dice', async ({ page, server }) => {
  server.trips.lisbona = lisbon(); server.trips.vuoto = { votes: [], photos: [], items: [{ col: 'trip', id: 'info', o: 0, data: { name: 'Vuoto' } }] }
  await page.goto('/lisbona/mappa'); await expect(map(page).locator('.pin')).toHaveCount(1); await expect(layer(page, 'Benzina')).toHaveCount(0)
  await page.goto('/vuoto/mappa'); await expect(page.getByRole('main')).toContainText('Nessun luogo ha una posizione')
})
test('solo luoghi senza giorno: la mappa si apre lo stesso', async ({ page, server }) => {
  for (const i of server.trips[ISL]!.items) if (i.col === 'places') delete i.data.day
  await tilesOn(page); await page.goto(`/${ISL}/mappa`); await expect(map(page).getByRole('button', { name: 'Lontano' })).toBeInViewport()
})
test('una lettura senza novità non rifà i punti: il riquadro aperto resta aperto', async ({ page, server }) => {
  await page.goto(`/${ISL}/mappa`); const p = map(page).getByRole('button', { name: 'Canyon segreto' }); await expect(p).toBeVisible(); await p.evaluate((e) => { e.dataset.prima = '1' })
  const n = server.calls.filter((c) => c.fn === 'trip_state').length; await page.evaluate(() => dispatchEvent(new Event('online'))); await expect.poll(() => server.calls.filter((c) => c.fn === 'trip_state').length).toBeGreaterThan(n); await page.waitForTimeout(400)
  await expect(p).toHaveAttribute('data-prima', '1')
})
