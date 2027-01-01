import type { Page } from '@playwright/test'
import { expect, ISL, lisbon, test, type Server } from './site'

const info = (s: Server, trip = ISL) => s.trips[trip]!.items.find((i) => i.col === 'trip')!.data
const nav = (page: Page) => page.getByRole('navigation', { name: 'Spazi' })
const main = (page: Page) => page.getByRole('main')

test('Guida: consigli con i loro link, e contatti da toccare', async ({ page }) => {
  await page.goto(`/${ISL}/oggi`)
  await nav(page).getByRole('link', { name: 'Guida', exact: true }).click()
  await expect(page).toHaveURL(`/${ISL}/consigli`)
  await main(page).getByRole('link', { name: /Guidare/ }).click()
  await expect(page.getByText('Fari sempre accesi')).toBeVisible()
  await expect(main(page).getByRole('link', { name: 'example.org/limiti' })).toHaveAttribute('href', 'https://example.org/limiti')
  await nav(page).getByRole('link', { name: 'Contatti' }).click()
  await expect(page.getByRole('link', { name: 'Chiama Soccorso stradale' })).toHaveAttribute('href', 'tel:+3545550123')
  await expect(page.getByRole('link', { name: /^Chiama Ufficio/ })).toHaveCount(0)
  await main(page).getByRole('link', { name: /^Soccorso stradale/ }).click()
  await expect(page.getByRole('link', { name: '+354 555 01 23 (giorno e notte)' })).toHaveAttribute('href', 'tel:+3545550123')
  await expect(page.getByRole('link', { name: 'aiuto@example.org' })).toHaveAttribute('href', 'mailto:aiuto@example.org')
})
test('la ricerca trova un consiglio e un numero', async ({ page }) => {
  await page.goto(`/${ISL}/oggi`); await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.keyboard.press('/'); await page.getByRole('searchbox').fill('fari accesi')
  await page.getByRole('dialog').getByRole('link', { name: /Guidare/ }).click()
  await expect(page).toHaveURL(`/${ISL}/consigli/guide1`)
})
test('le cose islandesi solo nel viaggio in Islanda, e il menu segue il viaggio', async ({ page, server }) => {
  server.trips.lisbona = lisbon()
  await page.goto(`/${ISL}/consigli`)
  for (const n of ['Strade', 'Aurora']) await expect(nav(page).getByRole('link', { name: n })).toBeVisible()
  await expect(main(page).getByRole('link', { name: /SafeTravel/ })).toBeVisible()
  await page.locator('.trip').filter({ visible: true }).click()
  await page.getByRole('dialog').getByRole('link', { name: /Lisbona/ }).click()
  await nav(page).getByRole('link', { name: 'Guida', exact: true }).click()
  await expect(page).toHaveURL('/lisbona/consigli')
  await expect(main(page).getByRole('link', { name: /Emergenza/ })).toBeVisible()
  await expect(main(page).getByRole('link', { name: /SafeTravel/ })).toHaveCount(0)
  for (const n of ['Strade', 'Aurora']) await expect(nav(page).getByRole('link', { name: n })).toHaveCount(0)
  await page.goto('/lisbona/strade')
  await expect(page.getByRole('heading', { level: 1, name: /Non trovo/ })).toBeVisible()
})
test('sezioni speciali scelte a mano: anche fuori dal pacchetto, e nessuna se l\'elenco è vuoto', async ({ page, server }) => {
  server.trips.lisbona = lisbon(); info(server, 'lisbona').extra = 'aurora\nsconosciuta'; info(server).extra = ''
  await page.goto('/lisbona/consigli')
  await expect(nav(page).getByRole('link', { name: 'Aurora' })).toBeVisible(); await expect(nav(page).getByRole('link', { name: 'Strade' })).toHaveCount(0)
  await page.goto(`/${ISL}/consigli`)
  await expect(nav(page).getByRole('link', { name: 'Contatti' })).toBeVisible(); await expect(nav(page).getByRole('link', { name: 'Aurora' })).toHaveCount(0)
})
test('la valuta islandese non vale per gli altri viaggi; con un cambio c\'è il convertitore', async ({ page, server }) => {
  server.trips.londra = lisbon(); Object.assign(info(server, 'londra'), { name: 'Londra', rate: 0.8 })
  await page.goto('/londra/spese')
  await expect(page.getByRole('heading', { level: 1, name: 'Spese' })).toBeVisible()
  await expect(main(page)).not.toContainText('ISK'); await expect(page.getByLabel('Euro')).toHaveCount(0)
  await page.goto(`/${ISL}/spese`)
  await page.getByLabel('ISK', { exact: true }).fill('3.000'); await expect(page.getByLabel('Euro')).toHaveValue('20')
  await page.getByLabel('Euro').fill('10,5'); await expect(page.getByLabel('ISK', { exact: true })).toHaveValue('1575')
  await page.getByLabel('Euro').fill('boh'); await expect(page.getByLabel('ISK', { exact: true })).toHaveValue('')
})
test.describe('in viaggio', () => {
  test.use({ at: '2031-08-02T08:00:00Z' })
  test('il numero di emergenza si cambia per ogni viaggio', async ({ page, server }) => {
    info(server).sos = '999'
    await page.goto(`/${ISL}/oggi`)
    await expect(page.getByRole('link', { name: /Emergenza/ })).toHaveAttribute('href', 'tel:999')
    await page.goto(`/${ISL}/consigli`)
    await expect(page.getByRole('link', { name: /Emergenza/ })).toHaveAttribute('href', 'tel:999')
  })
})
