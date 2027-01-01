import type { Page } from '@playwright/test'
import { clock, daylight, nightWord } from '../src/core/sun'
import { expect, ISL, lisbon, test, type Server } from './site'

const near = (d: Date | undefined, zone: string, hhmm: string) => { const m = (s: string) => { const [h, n] = s.split(':').map(Number); return h! * 60 + n! }, x = Math.abs(m(clock(d!, zone)) - m(hhmm)); expect(Math.min(x, 1440 - x), `${clock(d!, zone)} invece di ${hhmm}`).toBeLessThanOrEqual(3) }
test('sole: alba e tramonto noti, notte polare e sole di mezzanotte', () => {
  const london = daylight('2027-06-21', 51.5, -0.12)!; near(london.rise, 'Europe/London', '04:43'); near(london.set, 'Europe/London', '21:21')
  const milan = daylight('2027-12-21', 45.46, 9.19)!; near(milan.rise, 'Europe/Rome', '08:00'); near(milan.set, 'Europe/Rome', '16:42')
  const rvk = daylight('2027-12-21', 64.14, -21.93)!; near(rvk.rise, 'Atlantic/Reykjavik', '11:22'); near(rvk.set, 'Atlantic/Reykjavik', '15:30')
  const june = daylight('2027-06-21', 69.65, 18.96)!; expect(june).toMatchObject({ rise: undefined, hours: 24, dark: null }); expect(nightWord(june)).toMatch(/^Notte chiara/)
  const dec = daylight('2027-12-21', 69.65, 18.96)!; expect(dec).toMatchObject({ rise: undefined, hours: 0 }); expect(nightWord(dec)).toBe('Notte buia')
  const pole = daylight('2027-12-21', 78.2, 15.6)!; expect(+pole.dark![1] - +pole.dark![0]).toBeGreaterThan(23.5 * 36e5) // buio tutto il giorno, non «mai buio»
  expect(daylight('', 1, 1)).toBeNull(); expect(daylight('2027-01-01', NaN, 1)).toBeNull()
})

const nights = (page: Page) => page.locator('.nights > li') // ogni notte contiene l'elenco delle sue ore
const dates = (s: Server, ds: string[]) => s.trips[ISL]!.items.filter((i) => i.col === 'days').forEach((i, n) => { i.data.date = ds[n] })
const norway = () => { const b = lisbon(); b.items[0]!.data = { name: 'Norvegia', start: '2031-12-20', end: '2031-12-21', members: 'Anna', extra: 'aurora' }; b.items[1]!.data.date = '2031-12-20'; b.items[2]!.data = { name: 'Tromsø', day: 'Giorno 1', lat: 69.65, lon: 18.96 }; return b }

test.describe('a settembre', () => {
  test.use({ at: '2031-09-20T20:00:00Z' })
  for (const old of [true, false]) test('previsione con il formato NOAA ' + (old ? 'vecchio' : 'nuovo'), async ({ page, server }) => {
    server.oldKp = old; await page.goto('/aurora'); await expect(page).toHaveURL(`/${ISL}/aurora`)
    await expect(nights(page).first()).toContainText('Stanotte'); await expect(nights(page).first()).toContainText('Buone probabilità'); await expect(nights(page).first()).toContainText('4,0'); await expect(nights(page).first()).toContainText('20%')
    await expect(nights(page).first()).toContainText('Città') // fuori dal viaggio: il primo luogo con una posizione
  })
  test('cielo coperto, attività debole', async ({ page, server }) => {
    server.cloud = { '64.1': 90 }; await page.goto(`/${ISL}/aurora`); await expect(nights(page).first()).toContainText('cielo coperto')
    server.cloud = {}; server.kp = 1; await page.evaluate(() => indexedDB.deleteDatabase('viaggi')); await page.evaluate(() => sessionStorage.clear()); await page.goto(`/${ISL}/aurora`)
    await expect(nights(page).first()).toContainText('attività debole')
  })
  test('in viaggio ogni notte ha il suo posto; senza rete restano le nuvole scaricate, con la loro data', async ({ page, server }) => {
    dates(server, ['2031-09-20', '2031-09-21', '2031-09-22']); server.cloud = { '64.1': 20, '63.4': 60 }
    await page.goto(`/${ISL}/aurora`)
    await expect(nights(page).nth(1)).toContainText('60%'); await expect(nights(page).nth(1)).toContainText('Possibile'); await expect(nights(page).nth(1)).toContainText('Lagonascosto')
    await expect(nights(page).nth(2)).toContainText('Lagonascosto') // senza luoghi si resta dove si era
    server.down = true; await page.clock.setFixedTime(new Date('2031-09-21T20:00:00Z')); await page.reload()
    await expect(nights(page).first()).toContainText('60%'); await expect(page.getByText(/Nuvole scaricate sabato 20 settembre/)).toBeVisible()
  })
  test('la colonna Notte compare solo se le notti sono diverse', async ({ page, server }) => {
    dates(server, ['2031-09-20', '2031-09-21', '2031-09-22'])
    await page.goto(`/${ISL}/aurora`); await expect(page.getByText(/^Vale per tutte le notti/)).toBeVisible(); await expect(page.getByRole('columnheader', { name: 'Notte' })).toHaveCount(0)
    dates(server, ['2031-07-01', '2031-09-21', '2031-09-22']); await page.reload()
    await expect(page.getByRole('columnheader', { name: 'Notte' })).toBeVisible(); await expect(page.getByText(/^Vale per tutte le notti/)).toHaveCount(0)
  })
})
test.describe('all\'una di notte', () => {
  test.use({ at: '2031-09-20T01:00:00Z' })
  test('la notte in corso è ancora stanotte', async ({ page }) => {
    await page.goto(`/${ISL}/aurora`)
    await expect(nights(page).nth(0)).toContainText('Stanotte'); await expect(nights(page).nth(1)).toContainText('Sabato 20'); await expect(nights(page).nth(2)).toContainText('Domenica 21')
  })
})
test.describe('in giugno', () => {
  test.use({ at: '2031-06-20T22:00:00Z' })
  test('non fa mai buio', async ({ page }) => { await page.goto(`/${ISL}/aurora`); await expect(nights(page).first()).toContainText('Troppo chiaro'); await expect(page.getByRole('main')).not.toContainText(/NaN|Invalid/) })
})
test.describe('in Norvegia a dicembre', () => {
  test.use({ at: '2031-12-20T18:00:00Z' })
  test('ora del posto e sole che non sorge', async ({ page, server }) => {
    server.trips.norvegia = norway(); await page.goto('/norvegia/aurora')
    await expect(nights(page).first()).toContainText('Tromsø')
    const from = clock(daylight('2031-12-20', 69.65, 18.96)!.dark![0], 'Europe/Oslo')
    await expect(nights(page).first()).toContainText('dalle ' + from); await expect(page.getByRole('main')).toContainText('non sorge'); await expect(page.getByRole('main')).not.toContainText(/NaN|Invalid|Reykjav/)
  })
})
test.describe('mesi prima del viaggio', () => {
  test.use({ at: '2031-02-02T20:00:00Z' })
  test('anche i giorni senza previsioni hanno l\'ora del posto, e le barre delle nuvole partono dalla stessa riga', async ({ page }) => {
    await page.goto(`/${ISL}/aurora`); await expect(page.getByRole('main')).toContainText('Orari del posto')
    const sunset = (await page.locator('tbody td:nth-child(3)').allTextContents()).map((x) => Number(x.slice(0, 2))); expect(sunset.length).toBeGreaterThan(1); for (const h of sunset) expect([21, 22]).toContain(h) // in Italia sarebbero le 23 o mezzanotte
    const low = await page.locator('.hours').first().locator('i').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().bottom))); expect(new Set(low).size).toBe(1)
  })
})
test('senza luoghi con una posizione lo spiega', async ({ page, server }) => {
  server.trips.vuoto = { votes: [], photos: [], items: [{ col: 'trip', id: 'info', o: 0, data: { name: 'Vuoto', extra: 'aurora' } }] }
  await page.goto('/vuoto/aurora'); await expect(page.getByRole('main')).toContainText('Serve almeno un luogo con una posizione')
})
test.describe('durante il viaggio', () => {
  test.use({ at: '2031-08-02T08:00:00Z' })
  test('Oggi: alba, tramonto e cosa controllare', async ({ page }) => {
    await page.goto(`/${ISL}/oggi`); const l = daylight('2031-08-02', 63.61, -19.99)!
    await expect(page.getByRole('main')).toContainText(`${clock(l.rise!, 'Atlantic/Reykjavik')} – ${clock(l.set!, 'Atlantic/Reykjavik')}`)
    await expect(page.getByRole('main').getByRole('link', { name: 'Strade' })).toBeVisible(); await page.getByRole('main').getByRole('link', { name: 'Aurora' }).click(); await expect(page).toHaveURL(`/${ISL}/aurora`)
  })
  test('Pronti: strade e nuvole si scaricano con il resto', async ({ page }) => {
    await page.goto(`/${ISL}/pronti`); const line = (n: string) => page.getByRole('main').getByRole('listitem').filter({ hasText: n })
    await expect(line('Strade')).toContainText('Manca'); await expect(line('Nuvole')).toContainText('0 notti su 2')
    await page.getByRole('button', { name: 'Scarica quello che manca' }).click()
    await expect(line('Strade')).toContainText('Pronto'); await expect(line('Nuvole')).toContainText('2 notti su 2')
  })
})
test.describe('fuori dall\'Islanda', () => {
  test.use({ at: '2031-12-20T18:00:00Z' })
  test('niente previsioni islandesi', async ({ page, server }) => {
    server.trips.norvegia = norway(); await page.goto('/norvegia/aurora'); await expect(page.getByRole('link', { name: /NOAA: indice Kp/ })).toBeVisible(); await expect(page.getByRole('link', { name: /Vedur/ })).toHaveCount(0)
    await page.goto(`/${ISL}/aurora`); await expect(page.getByRole('link', { name: /Vedur/ })).toBeVisible()
  })
})
