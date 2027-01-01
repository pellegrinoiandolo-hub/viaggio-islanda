import type { Page } from '@playwright/test'
import { expect, ISL, test } from './site'

const line = (page: Page, name: string) => page.getByRole('main').getByRole('listitem').filter({ has: page.getByText(name, { exact: true }) })
const pic = { id: 'f1', path: 'cartella/1.jpg', col: '', item: '', label: '', by: 'Bruno', cap: '', day: '2031-08-01' }
const settled = async (page: Page) => { await page.goto(`/${ISL}/pronti`); await page.evaluate(() => navigator.serviceWorker.ready); await expect(line(page, 'Sito')).toContainText('Pronto') }

test.describe('la sera prima di partire', () => {
  test.use({ at: '2031-07-31T18:00:00Z' })
  test('dice cosa manca, lo scarica, e la mappa si riempie guardandola', async ({ page, server }) => {
    server.trips[ISL]!.photos.push(pic)
    await page.goto('/pronti'); await expect(page).toHaveURL(`/${ISL}/pronti`); await settled(page)
    await expect(line(page, 'Piano del viaggio')).toContainText('Pronto')
    await expect(line(page, 'Meteo')).toContainText('Manca'); await expect(line(page, 'Meteo')).toContainText('0 giorni su 2') // il terzo non ha luoghi
    await expect(line(page, 'Mappa')).toContainText('Manca'); await expect(line(page, 'Mappa').getByRole('link')).toHaveAttribute('href', `/${ISL}/viaggio?g=1&vista=mappa`)
    await page.evaluate(() => caches.delete('foto-v1'))
    await page.getByRole('button', { name: 'Scarica quello che manca' }).click()
    await expect(line(page, 'Meteo')).toContainText('Pronto'); await expect(line(page, 'Foto')).toContainText('Pronto')
    expect(await page.evaluate(async () => (await (await caches.open('foto-v1')).keys()).some((r) => r.url.endsWith('cartella/1.jpg')))).toBe(true)
    await expect(page.getByRole('main')).toContainText('Manca una cosa')
    await expect(page.getByRole('button', { name: 'Scarica quello che manca' })).toHaveCount(0) // resta solo la mappa, che non si scarica
    await page.evaluate(async () => { const c = await caches.open('tiles-v1'), t = (a: number, b: number, z: number) => { const r = a * Math.PI / 180, n = 2 ** z; return `https://tile.openstreetmap.org/${z}/${Math.floor((b + 180) / 360 * n)}/${Math.floor((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * n)}.png` }
      for (const [a, b] of [[64.14, -21.93], [63.61, -19.99], [63.53, -19.51], [63.42, -19.01]]) await c.put(t(a!, b!, 11), new Response('x')) })
    await settled(page)
    await expect(page.getByRole('main')).toContainText('Tutto pronto')
  })
})
test('mesi prima il meteo non c\'è ancora e non conta come mancante', async ({ page }) => {
  await settled(page)
  await expect(line(page, 'Meteo')).toContainText('Non ancora')
})
test('senza rete e con modifiche in attesa lo dice, e il tasto è spento', async ({ page, server }) => {
  await settled(page)
  server.down = true; await page.evaluate(() => dispatchEvent(new Event('offline')))
  await page.getByRole('navigation', { name: 'Spazi' }).getByRole('link', { name: 'Prenotazioni' }).click()
  await page.getByRole('checkbox', { name: 'Fatto: Comprare la mappa' }).click()
  await page.getByRole('navigation', { name: 'Spazi' }).getByRole('link', { name: 'Pronti' }).click()
  await expect(line(page, 'Piano del viaggio')).toContainText('1 modifica da inviare'); await expect(line(page, 'Piano del viaggio')).toContainText('Manca')
  await expect(page.getByRole('button', { name: 'Scarica quello che manca' })).toBeDisabled()
})
test('come mettere l\'icona sul telefono', async ({ page }) => {
  await page.goto(`/${ISL}/pronti`)
  await expect(page.getByRole('heading', { level: 2, name: 'Icona sul telefono' })).toBeVisible()
  await page.evaluate(() => { const e = new Event('beforeinstallprompt') as any; e.prompt = () => { (window as any).asked = true }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); dispatchEvent(e) })
  await page.getByRole('button', { name: 'Installa' }).click()
  expect(await page.evaluate(() => (window as any).asked)).toBe(true)
  await expect(page.getByText('Il sito è installato')).toBeVisible()
})
