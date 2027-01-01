import { mapsRoute, variantStops } from '../src/core/plan'
import { fold } from '../src/core/util'
import { expect, ISL, test, type Server } from './site'

const info = (s: Server) => s.trips[ISL]!.items.find((i) => i.col === 'trip')!.data
test('nomi senza badare ad accenti, maiuscole e lettere islandesi; quelli non trovati si saltano', () => {
  expect(fold('  Jökulsárlón Þingvellir Ægir Borðeyri ')).toBe('jokulsarlon thingvellir aegir bordeyri')
  const p = (id: string, name: string, lat?: number) => ({ id, o: 0, name, lat, lon: lat && -19 })
  const places = [p('a', 'Jökulsárlón', 64), p('b', 'Vík í Mýrdal', 63), p('c', 'Senza punto')]
  expect(variantStops({ id: 'v', o: 0, stops: 'vik\nBoh\njokulsarlon\nSenza punto' }, places).map((x) => x.id)).toEqual(['b', 'a'])
})
test('percorso per Google Maps: in ordine, al massimo nove tappe in mezzo', () => {
  expect(mapsRoute([[1, 2]])).toBe('')
  expect(mapsRoute([[1, 2], [3, 4]])).toBe('https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=1,2&destination=3,4')
  const u = new URL(mapsRoute(Array.from({ length: 15 }, (_, i): [number, number] => [i, i])))
  expect(u.searchParams.get('destination')).toBe('14,14'); expect(u.searchParams.get('waypoints')!.split('|')).toHaveLength(9)
})
test('variante: a favore, contro e percorso sulla mappa', async ({ page }) => {
  await page.goto('/varianti'); await expect(page).toHaveURL(`/${ISL}/varianti`)
  await page.getByRole('link', { name: /Giro corto/ }).click()
  await expect(page.getByText('Meno strada')).toBeVisible(); await expect(page.getByText('Niente canyon')).toBeVisible()
  await expect(page.locator('.pin')).toHaveCount(2)
  await page.getByRole('button', { name: /Mi piace/ }).click()
  await expect(page.getByText('Piace a Anna')).toBeVisible()
})
test('dal giorno si apre tutto il percorso in Google Maps', async ({ page }) => {
  await page.goto(`/${ISL}/viaggio?g=2`)
  await expect(page.getByRole('link', { name: 'Apri il percorso in Google Maps' })).toHaveAttribute('href', /origin=64\.14,-21\.93&destination=63\.42,-19\.01&waypoints=63\.61,-19\.99%7C63\.53,-19\.51$/)
  await page.goto(`/${ISL}/viaggio?g=1`)
  await expect(page.getByRole('heading', { level: 1, name: 'Arrivo in città' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Apri il percorso in Google Maps' })).toHaveCount(0)
})
test('i dati del viaggio si cambiano dal menu; i voli si vedono in Oggi', async ({ page, server }) => {
  await page.goto(`/${ISL}/oggi`)
  await expect(page.getByText('Volo di prova, ore 9')).toBeVisible()
  await page.getByRole('button', { name: /Viaggio di prova/ }).first().click()
  const box = page.getByRole('dialog')
  await box.getByText('Dati del viaggio').click()
  await box.getByLabel('Nome del viaggio').fill('Isola'); await box.getByLabel('Budget a persona').fill('1500')
  await box.getByLabel('Partecipanti').fill('Anna\nBruno\nAmico 3\nCarla')
  await box.getByRole('button', { name: 'Fine' }).click()
  await expect(page.getByRole('button', { name: /Isola/ }).first()).toBeVisible()
  await expect.poll(() => info(server)).toMatchObject({ name: 'Isola', budget: 1500, members: 'Anna\nBruno\nAmico 3\nCarla', start: '2031-08-01' })
})
test('togliere chi ha delle spese avvisa prima', async ({ page, server }) => {
  await page.goto(`/${ISL}/spese`)
  await page.getByRole('button', { name: /Viaggio di prova/ }).first().click()
  const box = page.getByRole('dialog')
  await box.getByText('Dati del viaggio').click()
  await box.getByLabel('Partecipanti').fill('Anna'); await box.getByLabel('Nome del viaggio').focus()
  await expect(box.getByRole('alert')).toContainText('Bruno'); await expect(box.getByRole('alert')).not.toContainText('Amico 3')
  expect(info(server).members).toBe('Anna\nBruno\nAmico 3')
  await box.getByRole('button', { name: 'Togli lo stesso' }).click()
  await expect.poll(() => info(server).members).toBe('Anna')
  await box.getByRole('button', { name: 'Fine' }).click()
  await expect(page.getByRole('region', { name: 'Da sistemare' })).toContainText('Cena')
})
