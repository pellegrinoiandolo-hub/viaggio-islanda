import { expect, ISL, lisbon, test } from './site'
import { collect } from '../src/core/collect'

const SPACES = ['Oggi', 'Viaggio', 'Prepara', 'Gruppo', 'Guida']
for (const [w, h] of [[390, 844], [820, 1180], [1280, 800]] as const) test(`cinque spazi a ${w} px`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h })
  await page.goto('/')
  await expect(page).toHaveURL(`/${ISL}/oggi`)
  const nav = page.getByRole('navigation', { name: 'Spazi' }), links = nav.getByRole('link', { name: new RegExp(`^(${SPACES.join('|')})$`) })
  await expect(links).toHaveText(SPACES)
  for (const l of await links.all()) { const b = (await l.boundingBox())!; expect(b.height).toBeGreaterThanOrEqual(44); expect(b.width).toBeGreaterThanOrEqual(44) }
  const b = (await nav.boundingBox())!
  w < 820 ? expect(b.y + b.height).toBeCloseTo(h, 0) : expect(b.x).toBe(0)
  await nav.getByRole('link', { name: 'Viaggio', exact: true }).click()
  await expect(nav.getByRole('link', { name: 'Viaggio', exact: true })).toHaveAttribute('aria-current', 'page')
  await page.getByRole('link', { name: 'Escursioni' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Escursioni' })).toBeVisible()
  await expect(nav.getByRole('link', { name: 'Viaggio', exact: true })).toHaveAttribute('aria-current', 'page')
  await page.goBack(); await expect(page).toHaveURL(/\/viaggio/)
  await page.goBack(); await expect(page).toHaveURL(/\/oggi/)
})

test('una cartella in più è una sezione in più', () => {
  const s = (id: string, order?: number) => ({ default: { id, order, space: 'guida' as const, title: id, path: id, fields: [], label: () => id } })
  expect(collect({ 'b/index.ts': s('b'), 'a/index.ts': s('a', 1), 'c/index.ts': s('c') }).map((x) => x.id)).toEqual(['a', 'b', 'c'])
  expect(() => collect({ x: s('a'), y: s('a') })).toThrow(/a/)
})

test('i vecchi indirizzi portano al posto nuovo', async ({ page }) => {
  for (const [from, to] of [['/luoghi#places2', `/${ISL}/luoghi/places2`], ['/itinerario', `/${ISL}/viaggio`], ['/mappa', `/${ISL}/mappa`], ['/strade', `/${ISL}/strade`], ['/aurora', `/${ISL}/aurora`], ['/contatti', `/${ISL}/contatti`], ['/guida#guide1', `/${ISL}/consigli/guide1`], ['/mappa?g=2', `/${ISL}/mappa?g=2`], ['/acquisti#shop1', `/${ISL}/acquisti/shop1`]] as const) {
    await page.goto(from)
    await expect(page).toHaveURL(to)
  }
})

test('con più viaggi si sceglie, poi si cambia dal nome in alto', async ({ page, server }) => {
  server.trips.lisbona = lisbon()
  server.trips.vecchio = { votes: [], photos: [], items: [{ col: 'trip', id: 'info', o: 0, data: { name: 'Vecchio', archived: true } }] }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('link', { name: /Vecchio/ })).toHaveCount(0)
  await page.getByRole('link', { name: /Lisbona/ }).click()
  await expect(page).toHaveURL(/\/lisbona\/oggi/)
  await page.getByRole('button', { name: /Lisbona/ }).click()
  await page.getByRole('dialog').getByRole('link', { name: /Viaggio di prova/ }).click()
  await expect(page).toHaveURL(`/${ISL}/oggi`)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('tema scelto e ricordato', async ({ page }) => {
  await page.goto('/')
  const dark = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  await expect.poll(dark).toBe('rgb(255, 255, 255)')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect.poll(dark).toBe('rgb(16, 38, 26)')
  await page.getByRole('button', { name: /Viaggio di prova/ }).first().click()
  await page.getByRole('button', { name: 'Chiaro' }).click()
  await expect.poll(dark).toBe('rgb(255, 255, 255)')
  await page.reload()
  await expect.poll(dark).toBe('rgb(255, 255, 255)')
})

test('tastiera: vai al contenuto, focus sulla pagina nuova, finestra chiusa con Esc', async ({ page }) => {
  await page.goto(`/${ISL}/luoghi`)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Vai al contenuto' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()
  await page.getByRole('navigation', { name: 'Spazi' }).getByRole('link', { name: 'Guida', exact: true }).press('Enter')
  await expect(page.getByRole('main')).toBeFocused()
  await expect(page).toHaveTitle(/Consigli/)
  const b = page.getByRole('button', { name: /Viaggio di prova/ }).first()
  await b.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(b).toBeFocused()
})

test('indirizzi che non esistono: viaggio, pagina e voce', async ({ page }) => {
  for (const u of ['/atlantide/oggi', `/${ISL}/boh`, `/${ISL}/luoghi/manca`]) {
    await page.goto(u)
    await expect(page.getByRole('heading', { level: 1, name: /Non trovo/ })).toBeVisible()
    await expect(page.getByRole('main').getByRole('link').first()).toBeVisible()
  }
})

test('luoghi per giorno, e una voce nuova lasciata vuota sparisce', async ({ page, server }) => {
  await page.goto(`/${ISL}/luoghi`)
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText(['Giorno 1', 'Giorno 2', 'Senza un giorno'])
  const n = server.trips[ISL]!.items.length
  await page.getByRole('button', { name: 'Aggiungi luogo' }).click()
  await page.getByRole('button', { name: 'Fine' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect.poll(() => server.trips[ISL]!.items.length).toBe(n)
  await page.getByRole('button', { name: 'Aggiungi luogo' }).click()
  await page.getByLabel('Nome', { exact: true }).fill('Faro')
  await page.getByRole('button', { name: 'Fine' }).click()
  await expect(page.getByRole('link', { name: /Faro/ })).toBeVisible()
  await expect.poll(() => server.trips[ISL]!.items.at(-1)).toMatchObject({ col: 'places', o: 7, data: { name: 'Faro' } })
})
