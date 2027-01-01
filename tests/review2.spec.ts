import type { Page } from '@playwright/test'
import { settle } from '../src/core/costs'
import { parseNum } from '../src/core/util'
import { expect, ISL, test, tilesOn, type Server } from './site'

const drawn = (page: Page) => expect.poll(() => page.evaluate(() => { const all = document.querySelectorAll('.leaflet-tile'); return all.length > 0 && [...all].every((t) => t.classList.contains('leaflet-tile-loaded')) })).toBe(true).then(() => page.waitForTimeout(300)) // il salvataggio segue l'ultima tessera
const col = (s: Server, c: string) => s.trips[ISL]!.items.filter((i) => i.col === c)
test('importi scritti all\'italiana; le coordinate restano decimali', () => {
  expect(['12.500', '1.250,00', '1.250.000', '12,50', '12.5', '25€', '1 250', '1,250.00', '0', '-3'].map((t) => parseNum(t))).toEqual([12500, 1250, 1250000, 12.5, 12.5, 25, 1250, 1250, 0, -3])
  expect(['12.50.1', 'boh', '1.25,0', '12 o 13'].map((t) => parseNum(t))).toEqual([NaN, NaN, NaN, NaN])
  expect(parseNum('63.610', true)).toBe(63.61)
})
test('una spesa senza importo si segnala; zero scritto apposta no', () => {
  const c = (id: string, amount: unknown) => ({ id, o: 0, amount, cur: 'EUR', payer: 'A' })
  expect(settle([c('a', undefined), c('b', ''), c('c', 'boh'), c('d', 0), c('e', 10)], { members: ['A', 'B'] }).odd.map((x) => x.id)).toEqual(['a', 'b', 'c'])
})
test('importo con le migliaia salvato giusto; uno illeggibile avvisa anche dopo aver chiuso', async ({ page, server }) => {
  await page.goto(`/${ISL}/spese`)
  const add = async (desc: string, n: string) => { await page.getByRole('button', { name: 'Aggiungi spesa' }).click(); await page.getByLabel('Descrizione').fill(desc); await page.getByLabel('Importo').fill(n); await page.goBack(); await expect(page.getByRole('dialog')).toHaveCount(0) }
  await add('Hotel', '1.250,00')
  await expect.poll(() => col(server, 'costs').find((i) => i.data.desc === 'Hotel')?.data.amount).toBe(1250)
  await add('Museo', '12 o 13')
  await expect(page.getByText(/Importo non salvato/)).toBeVisible()
  await expect(page.getByRole('region', { name: 'Da sistemare' })).toContainText('Museo, senza importo')
})
test('una foto non caricata si sa anche se la finestra è già chiusa', async ({ page, server }) => {
  server.upload = 'no'
  await page.goto(`/${ISL}/idee`)
  let free = () => {}; const held = new Promise<void>((ok) => { free = ok })
  await page.route(/storage\/v1\/object\/photos/, async (r) => { await held; await r.fallback() })
  await page.getByRole('button', { name: 'Aggiungi', exact: true }).filter({ visible: true }).click()
  await page.getByRole('dialog').locator('input[type=file]').setInputFiles('public/img/p02.jpg')
  await expect(page.getByText('Carico…')).toBeVisible()
  await page.getByRole('button', { name: 'Fine' }).click(); await expect(page.getByRole('dialog')).toHaveCount(0)
  free(); await expect(page.getByText(/Non caricata: p02\.jpg/)).toBeVisible()
})
test('una nota non ancora salvata si ritrova tornando nel diario', async ({ page }) => {
  await page.goto(`/${ISL}/diario`)
  await page.getByLabel('Nuova nota').fill('A metà'); await page.goto(`/${ISL}/spese`); await page.goto(`/${ISL}/diario`)
  await expect(page.getByLabel('Nuova nota')).toHaveValue('A metà')
  await page.getByRole('button', { name: 'Salva la nota' }).click(); await expect(page.getByLabel('Nuova nota')).toHaveValue('')
  await page.reload(); await expect(page.getByRole('list').getByText('A metà')).toBeVisible(); await expect(page.getByLabel('Nuova nota')).toHaveValue('')
})
for (const far of [false, true]) test(`Pronti conta un giorno solo dopo averne aperto la mappa${far ? ', anche se lungo' : ''}`, async ({ page, server }) => {
  await tilesOn(page); await page.setViewportSize({ width: 390, height: 844 })
  if (far) Object.assign(col(server, 'places').find((i) => i.data.name === 'Cascata alta')!.data, { lon: -14.2 })
  const map = page.getByRole('main').getByRole('listitem').filter({ has: page.getByText('Mappa', { exact: true }) })
  await page.goto(`/${ISL}/pronti`); await page.evaluate(() => navigator.serviceWorker.ready)
  await expect(map).toContainText('0 giorni su 2'); await map.getByRole('link').click()
  await expect(page.locator('.pin')).toHaveCount(1); await drawn(page); await page.goBack()
  await expect(map).toContainText('1 giorno su 2'); await expect(map).toContainText('Manca')
  await map.getByRole('link', { name: 'Apri la mappa del giorno 2' }).click()
  await expect(page.locator('.pin')).toHaveCount(4); await drawn(page); await page.goBack()
  await expect(map).toContainText('Pronto')
  await page.evaluate(() => caches.delete('tiles-v1')); await expect(map).toContainText('0 giorni su 2')
})
