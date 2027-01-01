import { expect, ISL, LONG, sent, test } from './site'
import type { Page } from '@playwright/test'

const go = (page: Page, q = '?g=2') => page.goto(`/${ISL}/viaggio${q}`)
const posters = (page: Page) => page.getByRole('group', { name: 'Giorni' }).getByRole('button')
const stops = (page: Page) => page.getByRole('list', { name: 'Tappe del giorno' }).getByRole('listitem')

test('aprire un giorno cambia indirizzo, titolo, tappe e programma', async ({ page }) => {
  await go(page, '')
  await expect(page.getByRole('heading', { level: 1, name: 'Arrivo in città' })).toBeVisible()
  await posters(page).nth(1).click()
  await expect(page).toHaveURL(/g=2/)
  await expect(page.getByRole('heading', { level: 1, name: 'Le cascate' })).toBeVisible()
  await expect(stops(page)).toHaveCount(3)
  await expect(stops(page).nth(0)).toContainText('Cascata alta')
  await expect(page.getByText('Partenza presto')).toBeVisible()
  await expect(page.getByText('Portare la giacca')).toBeVisible()
  await expect(page.getByRole('link', { name: /Canyon segreto/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Sentiero/ })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Le cascate' })).toBeVisible()
})

test('manifesti da tastiera: le frecce spostano, Invio apre', async ({ page }) => {
  await go(page, '')
  await posters(page).first().focus()
  await page.keyboard.press('ArrowRight')
  await expect(posters(page).nth(1)).toBeFocused()
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight')
  await expect(posters(page).nth(2)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/g=3/)
  await expect(posters(page).nth(2)).toHaveAttribute('aria-current', 'true')
})

test('orario solo se scritto, durata e chilometri su strada', async ({ page }) => {
  await go(page)
  await expect(stops(page).nth(0)).toContainText('29 km')
  await expect(stops(page).nth(0)).not.toContainText(':')
  await expect(stops(page).nth(1)).toContainText('11:40')
  await stops(page).nth(1).getByRole('button').click()
  await expect(stops(page).nth(1).getByRole('link', { name: 'Portami lì' })).toHaveAttribute('href', 'https://www.google.com/maps/dir/?api=1&destination=63.53,-19.51')
})

test('senza percorso stradale non compaiono chilometri', async ({ page, server }) => {
  server.noRoad = true
  await go(page)
  await expect(stops(page)).toHaveCount(3)
  await expect(stops(page).filter({ hasText: 'km' })).toHaveCount(0)
})

test('quattordici giorni: i manifesti scorrono e quello aperto si vede', async ({ page, server }) => {
  const S = server.trips[ISL]!
  for (let n = 4; n <= 14; n++) S.items.push({ col: 'days', id: 'days' + n, o: n, data: { title: 'Giorno numero ' + n, date: '2031-08-' + String(n).padStart(2, '0') } })
  await go(page, '?g=13')
  await expect(posters(page)).toHaveCount(14)
  const strip = (await page.getByRole('group', { name: 'Giorni' }).boundingBox())!
  await expect.poll(async () => { const b = (await posters(page).nth(12).boundingBox())!; return b.x >= strip.x - 1 && b.x + b.width <= strip.x + strip.width + 1 }).toBe(true)
  expect((await posters(page).nth(2).boundingBox())!.width).toBeGreaterThanOrEqual(92)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
})

for (const w of [390, 820, 1280]) test(`nome lunghissimo e giorno senza foto a ${w} px`, async ({ page, server }) => {
  server.trips[ISL]!.items.find((i) => i.id === 'days2')!.data.title = LONG
  await page.setViewportSize({ width: w, height: 800 })
  await go(page)
  const h1 = page.getByRole('heading', { level: 1 })
  await expect(h1).toHaveText(LONG)
  for (const el of [h1, stops(page).nth(2)]) expect(await el.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  if (w >= 820) { const n = (await posters(page).nth(1).locator('b').boundingBox())!; expect(n.y, 'il numero non esce dal manifesto').toBeGreaterThanOrEqual(0) }
  await go(page, '?g=3')
  await expect(page.getByText('Nessun luogo per questo giorno')).toBeVisible()
  await expect(page.getByText('Pieno di benzina')).toBeVisible()
})

test('foto o mappa: percorso nel colore del giorno, chicche a parte', async ({ page }) => {
  await go(page)
  await page.getByRole('button', { name: 'Mappa' }).click()
  await expect(page).toHaveURL(/vista=mappa/)
  const map = page.getByRole('region', { name: 'Mappa del giorno' })
  await expect(map.locator('.pin')).toHaveCount(4)
  await expect(map.locator('.pin.small')).toHaveCount(1)
  await expect(map.locator('path[stroke="#6b4a17"]')).not.toHaveCount(0)
  await expect(map.getByText('OpenStreetMap')).toBeVisible()
  await map.locator('.pin').first().click()
  await expect(page).toHaveURL(/luoghi\/places2/)
  await page.goBack()
  await page.getByRole('button', { name: 'Foto' }).click()
  await expect(stops(page)).toHaveCount(3)
})

test('mappa senza rete: costa, punti e avviso', async ({ page, server }) => {
  await go(page)
  await expect(stops(page)).toHaveCount(3)
  server.down = true
  await page.getByRole('button', { name: 'Mappa' }).click()
  await expect(page.locator('.pin')).toHaveCount(4)
  await expect(page.locator('.leaflet-coast-pane path')).toHaveCount(1)
})

test('scheda del luogo: testi, collegamenti, visto e modifica', async ({ page, server }) => {
  await page.goto(`/${ISL}/luoghi/places2`)
  await expect(page.getByRole('heading', { level: 1, name: 'Cascata alta' })).toBeVisible()
  for (const t of ['Prima riga', 'Un altro', 'A pagamento', '45 min']) await expect(page.getByText(t)).toBeVisible()
  await expect(page.getByText('La storia')).toBeHidden()
  await page.getByText('Approfondimento').click()
  await expect(page.getByText('La storia')).toBeVisible()
  await expect(page.getByRole('link', { name: /Foto: Wikimedia Commons/ })).toHaveAttribute('href', 'https://example.org/foto')
  await page.getByRole('button', { name: 'Segna come visto' }).click()
  await expect.poll(() => server.trips[ISL]!.items.find((i) => i.id === 'places2')!.data.seen).toBe(true)
  await page.getByRole('button', { name: 'Modifica', exact: true }).click()
  await page.getByLabel('Orario previsto').fill('09:15')
  await page.getByRole('button', { name: 'Fine' }).click()
  await expect(page.getByText('09:15')).toBeVisible()
  await expect.poll(() => sent(server, 'trip_put').at(-1)!.p_patch).toEqual({ at: '09:15' })
})

test('escursione: voto e ordine', async ({ page, server }) => {
  server.trips[ISL]!.items.push({ col: 'hikes', id: 'hikes2', o: 2, data: { name: 'Anello', day: 'Giorno 2' } })
  await page.goto(`/${ISL}/escursioni/hikes2`)
  await page.getByRole('button', { name: /Mi piace/ }).click()
  await expect(page.getByRole('button', { name: /Mi piace/ })).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => server.trips[ISL]!.votes).toEqual([{ col: 'hikes', item: 'hikes2', member: 'Anna' }])
  await page.getByRole('button', { name: 'Modifica', exact: true }).click()
  await page.getByRole('button', { name: 'Sposta prima' }).click()
  await expect.poll(() => server.trips[ISL]!.items.filter((i) => i.col === 'hikes').sort((a, b) => a.o - b.o).map((i) => i.id)).toEqual(['hikes2', 'hikes1'])
})
