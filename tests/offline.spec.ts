import { readFileSync } from 'node:fs'
import { expect, ISL, test } from './site'

const cached = (page: any, name: string) => page.evaluate(async (n: string) => (await (await caches.open(n)).keys()).map((r) => new URL(r.url).pathname), name)

test('dopo una visita tutto si apre senza rete: pagine, mappa e foto mai viste', async ({ page, context, server }) => {
  server.trips[ISL]!.photos.push({ id: 'f1', path: 'cartella/1.jpg', col: 'places', item: 'places3', label: '', by: 'Anna', cap: '', day: null })
  await page.goto(`/${ISL}/oggi`)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect.poll(() => cached(page, 'foto-v1')).toEqual(expect.arrayContaining(['/img/p01.jpg', '/img/p07.jpg', '/storage/v1/object/public/photos/cartella/1.jpg']))
  server.down = true
  await context.setOffline(true)
  await page.goto(`/${ISL}/viaggio?g=2&vista=mappa`)
  await expect(page.locator('.pin')).toHaveCount(4)
  await page.goto(`/${ISL}/luoghi/places2`)
  await expect.poll(() => page.locator('.hero img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0)
  await page.goto(`/${ISL}/luoghi/places3`)
  await expect.poll(() => page.locator('.hero img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0)
  await expect(page.getByText(/Senza rete/)).toBeVisible()
})

test('le memorie del sito 1.x spariscono, le tessere della mappa restano; l\'installazione non scarica le foto', async ({ page }) => {
  await page.goto('/favicon.svg') // qui il sito non parte
  await page.evaluate(async () => { for (const n of ['app-vecchia', 'run-v1', 'tiles-v1']) await (await caches.open(n)).put('/x', new Response('x')) })
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect.poll(() => page.evaluate(() => caches.keys())).not.toContain('run-v1')
  const keys: string[] = await page.evaluate(() => caches.keys())
  expect(keys).toContain('tiles-v1'); expect(keys).not.toContain('app-vecchia')
  expect(readFileSync('dist/sw.js', 'utf8')).not.toContain('"/img/')
})
