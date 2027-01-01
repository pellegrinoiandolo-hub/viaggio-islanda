/* Difetti di aspetto che si possono misurare: niente fuori dallo schermo, bersagli abbastanza grandi, finestre che si chiudono con la loro animazione. */
import type { Locator, Page } from '@playwright/test'
import { fromTo } from '../src/core/util'
import { expect, ISL, LONG, test } from './site'

const wide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
const tall = async (l: Locator) => { const b = (await l.boundingBox())!; expect(Math.min(b.width, b.height), await l.innerText()).toBeGreaterThanOrEqual(44) }
const url = 'https://example.org/prenotazioni/conferma/8f3a9c2e7b1d4f60a5c8e2b9d7f1a3c6e4b8d0f2?lingua=italiano'

test.describe('telefono stretto', () => {
  test.use({ viewport: { width: 320, height: 640 }, at: '2031-08-02T08:00:00Z' })
  test('un indirizzo lungo non allarga la pagina', async ({ page, server }) => {
    const put = (id: string, patch: object) => Object.assign(server.trips[ISL]!.items.find((i) => i.id === id)!.data, patch)
    put('days2', { stops: 'Ritiro: ' + url + '\nPranzo', notes: url }); put('diary1', { day: 'days2', text: url })
    for (const [p, n] of [['oggi', 'Note'], ['viaggio?g=2', 'Note'], ['diario?g=2', 'Foto']]) { await page.goto(`/${ISL}/${p}`); await expect(page.getByRole('heading', { name: n, exact: true })).toBeVisible(); expect(await wide(page), p).toBeLessThanOrEqual(0) }
  })
  test('le tessere stanno su due colonne', async ({ page }) => {
    await page.goto(`/${ISL}/luoghi`); const day = page.getByRole('region', { name: 'Giorno 2' }).getByRole('listitem')
    expect((await day.nth(1).boundingBox())!.y).toBe((await day.nth(0).boundingBox())!.y); expect(await wide(page)).toBeLessThanOrEqual(0)
  })
})

test.describe('telefono', () => {
  test.use({ viewport: { width: 390, height: 800 } })
  test('bersagli da dito: chiamare, aprire Google Maps, annullare', async ({ page }) => {
    await page.goto(`/${ISL}/contatti`); await tall(page.getByRole('link', { name: 'Chiama Soccorso stradale' }))
    await page.goto(`/${ISL}/viaggio?g=2`); await tall(page.getByRole('link', { name: 'Apri il percorso in Google Maps' }))
    await page.goto(`/${ISL}/luoghi/places2`); await tall(page.getByRole('link', { name: 'Sito ufficiale' }))
    await page.goto(`/${ISL}/prenotazioni`); await page.getByRole('checkbox', { name: /Comprare la mappa/ }).click(); await tall(page.getByRole('button', { name: 'Annulla' }))
  })
  test('il tasto Aggiungi sta accanto al titolo in ogni elenco', async ({ page }) => {
    for (const p of ['prenotazioni', 'luoghi', 'escursioni', 'alloggi', 'bagaglio', 'acquisti', 'contatti']) {
      await page.goto(`/${ISL}/${p}`); const h = (await page.getByRole('heading', { level: 1 }).boundingBox())!, b = (await page.getByRole('main').getByRole('button', { name: /^Aggiungi / }).first().boundingBox())!
      expect(b.y, p).toBeLessThan(h.y + h.height); expect(h.height, p).toBeLessThan(60)
    }
  })
  test('una chicca senza foto non ha due icone una sull\'altra', async ({ page }) => {
    await page.goto(`/${ISL}/luoghi`); const t = page.getByRole('link', { name: /Canyon segreto/ }); await expect(t.locator('.gem')).toBeVisible(); await expect(t.locator('> svg')).toHaveCount(0)
  })
  test('senza foto una tessera è bassa, ma un nome lungo ci sta tutto', async ({ page, server }) => {
    server.trips[ISL]!.items.find((i) => i.id === 'stays2')!.data.name = LONG
    await page.goto(`/${ISL}/alloggi`); const low = page.getByRole('link', { name: /Casa sul porto/ }), full = page.getByRole('link', { name: /Lagonascosto/ }); await expect(full).toBeVisible()
    expect((await low.boundingBox())!.height).toBeLessThan(160)
    const [t, b, i] = [(await full.boundingBox())!, (await full.locator('b').boundingBox())!, (await full.locator('> svg').boundingBox())!]; expect(b.y).toBeGreaterThanOrEqual(i.y + i.height); expect(b.y + b.height).toBeLessThanOrEqual(t.y + t.height)
  })
  test('lo stato di una strada sta sempre sotto al nome', async ({ page }) => {
    await page.goto(`/${ISL}/strade`); const rows = page.locator('.roads').first().getByRole('listitem'); await expect(rows.first()).toBeVisible()
    for (const r of await rows.all()) { const [a, b] = [await r.locator('> span').first().boundingBox(), await r.locator('> span').last().boundingBox()]; expect(b!.y).toBeGreaterThanOrEqual(a!.y + a!.height); expect(b!.x).toBe(a!.x) }
  })
  test('Pronti: le spiegazioni usano tutta la larghezza', async ({ page }) => {
    await page.goto(`/${ISL}/pronti`); const li = page.locator('.checks li').first(); await expect(li).toBeVisible()
    const a = (await li.boundingBox())!, p = (await li.locator('p').boundingBox())!; expect(a.x + a.width - p.x - p.width).toBeLessThan(4)
  })
  test('una finestra si chiude con la sua animazione', async ({ page }) => {
    await page.goto(`/${ISL}/luoghi`); await page.getByRole('button', { name: 'Aggiungi', exact: true }).click(); await page.waitForTimeout(400)
    const moved = await page.evaluate(async () => { const s = document.querySelector<HTMLElement>('.sheet')!; [...s.querySelectorAll('button')].find((b) => b.textContent === 'Fine')!.click(); const seen: number[] = []
      for (let i = 0; i < 40 && s.isConnected; i++) { await new Promise(requestAnimationFrame); if (s.isConnected) seen.push(+getComputedStyle(s).opacity) } return seen.some((o) => o > .1 && o < .9) })
    expect(moved).toBe(true)
  })
  test('il colore in cima allo schermo segue il tema', async ({ page }) => {
    await page.goto(`/${ISL}/luoghi`); const top = () => page.evaluate(() => [document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content, getComputedStyle(document.documentElement).backgroundColor])
    const [a, b] = await top(); expect(a).toBe(b)
    await page.getByRole('button', { name: 'Viaggio di prova' }).click(); await page.getByRole('button', { name: 'Scuro' }).click(); const [c, d] = await top(); expect(c).toBe(d); expect(c).not.toBe(a)
  })
})

test.describe('aurora sul telefono', () => {
  test.use({ viewport: { width: 360, height: 740 }, at: '2031-09-20T20:00:00Z' })
  test('la tabella ci sta tutta, e le barre distinguono il cielo coperto da quello quasi coperto', async ({ page, server }) => {
    server.trips[ISL]!.items.filter((i) => i.col === 'days').forEach((i, n) => { i.data.date = ['2031-09-20', '2031-09-21', '2031-09-22'][n] }); server.cloud = { '64.1': 100, '63.4': 75 }
    await page.goto(`/${ISL}/aurora`); const box = page.getByRole('region', { name: 'Luce e buio' }); await expect(box).toContainText(LONG); await expect(box).toContainText('75%')
    expect(await box.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
    await tall(box.getByRole('link').first()); await expect(page.getByText('Nuvole ora per ora').first()).toBeVisible()
    const h = (n: number) => page.locator('.hours').nth(n).locator('i').first().evaluate((e) => e.getBoundingClientRect().height); expect(await h(1)).toBeLessThan(await h(0) * .85)
    await expect(page.locator('.nights > li').nth(1)).toContainText('Domenica 21 settembre')
  })
})

test('mappa senza posizioni: niente pulsanti per accendere punti che non si vedono', async ({ page, server }) => {
  for (const i of server.trips[ISL]!.items) delete i.data.lat
  await page.goto(`/${ISL}/mappa`); await expect(page.getByText('Nessun luogo ha una posizione.')).toBeVisible(); await expect(page.getByRole('group', { name: 'Cosa mostrare' })).toHaveCount(0); await expect(page.getByRole('main')).not.toContainText('Tocca un punto')
})
test('periodo: si scrive solo quello che cambia', () => {
  expect(fromTo('2027-08-07', '2027-08-14')).toBe('7–14 agosto 2027'); expect(fromTo('2027-07-30', '2027-08-03')).toBe('30 luglio – 3 agosto 2027')
  expect(fromTo('2027-12-30', '2028-01-02')).toBe('30 dicembre 2027 – 2 gennaio 2028'); expect(fromTo('2027-08-07', '2027-08-07')).toBe('7 agosto 2027')
})
test('le date di un viaggio non ripetono il mese', async ({ page, server }) => {
  await page.goto(`/${ISL}/luoghi`); await page.getByRole('button', { name: 'Viaggio di prova' }).click(); await expect(page.getByRole('dialog')).toContainText('1–3 agosto 2031')
  expect(server.calls.some((c) => c.fn === 'trip_put')).toBe(false)
})
test('un consiglio lungo non si ferma a metà parola', async ({ page, server }) => {
  const body = 'Benzina ogni volta che si può: negli altipiani non ci sono distributori, e tra un paese e il successivo possono esserci più di cento chilometri'
  server.trips[ISL]!.items.find((i) => i.id === 'guide1')!.data.body = body
  await page.goto(`/${ISL}/consigli`); await expect(page.getByRole('link', { name: /Guidare/ })).toContainText(body)
})
