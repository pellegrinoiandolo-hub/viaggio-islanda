import { expect, ISL, test } from './site'

const open = `/${ISL}/oggi`
const places = (s: any) => s.trips[ISL].items.filter((i: any) => i.col === 'places')

test.describe('prima', () => {
  test.use({ at: '2031-07-20T09:00:00Z' })
  test('conto alla rovescia e le tre cose più urgenti', async ({ page, server }) => {
    await page.goto(open)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mancano 12 giorni')
    const list = page.getByRole('list', { name: 'Da sistemare' }).getByRole('listitem')
    await expect(list).toHaveText([/Carta con PIN/, /Prenotare il bus/, /Comprare la mappa/])
    await page.getByRole('checkbox', { name: /Carta con PIN/ }).click()
    await expect(list.first()).toContainText('Prenotare il bus')
    await expect.poll(() => server.trips[ISL]!.items.find((i) => i.id === 'tasks4')!.data.done).toBe(true)
    await page.getByRole('button', { name: 'Annulla' }).click()
    await expect(list.first()).toContainText('Carta con PIN')
  })
})
test.describe('vigilia', () => {
  test.use({ at: '2031-07-31T20:00:00Z' })
  test('il giorno prima', async ({ page }) => { await page.goto(open); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Si parte domani') })
})
test.describe('durante', () => {
  test.use({ at: '2031-08-02T08:00:00Z' })
  test('prossima tappa, fatto, annulla, fine giornata', async ({ page, server }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(open)
    const h1 = page.getByRole('heading', { level: 1 })
    await expect(h1).toHaveText('Cascata alta')
    await expect(page.getByRole('link', { name: 'Portami lì' })).toHaveAttribute('href', /destination=63.61,-19.99/)
    const sos = page.getByRole('link', { name: /112/ })
    await expect(sos).toHaveAttribute('href', 'tel:112'); await expect(sos).toBeInViewport()
    await expect(page.getByText('45 min · 29 km')).toBeVisible()
    const done = page.getByRole('button', { name: 'Fatto' })
    await done.click(); await expect(h1).toHaveText('Cascata larga')
    await expect.poll(() => places(server)[1].data.seen).toBe(true)
    await page.getByRole('button', { name: 'Annulla' }).click(); await expect(h1).toHaveText('Cascata alta')
    await expect.poll(() => places(server)[1].data.seen).toBe(false)
    for (const _ of [1, 2, 3]) { await page.waitForTimeout(450); await done.click() }
    await expect(h1).toHaveText('Stanotte a Vík')
    await expect(page.getByText('Partenza presto')).toBeVisible()
  })
  test('meteo: letto, poi senza rete con la sua ora, e mai un riquadro vuoto', async ({ page, server }) => {
    await page.goto(open)
    await expect(page.getByText('Pioggia debole')).toBeVisible()
    await expect(page.getByText(/12°/)).toBeVisible()
    await page.clock.setFixedTime(new Date('2031-08-02T14:00:00Z'))
    server.down = true
    await page.reload()
    await expect(page.getByText(/Letto.*10:00/)).toBeVisible()
    await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open('viaggi'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'), s = t.objectStore('kv'); s.getAllKeys().onsuccess = (e: any) => e.target.result.filter((k: string) => k.startsWith('meteo:')).forEach((k: string) => s.delete(k)); t.oncomplete = ok } }))
    await page.reload()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cascata alta')
    await expect(page.getByRole('heading', { name: 'Meteo' })).toHaveCount(0)
  })
})
test.describe('un giorno senza luoghi', () => {
  test.use({ at: '2031-08-03T08:00:00Z' })
  test('mostra il titolo del giorno e il programma', async ({ page }) => {
    await page.goto(open)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Rientro')
    await expect(page.getByText('Pieno di benzina')).toBeVisible()
    await expect(page.getByRole('link', { name: /112/ })).toBeVisible()
  })
})
test.describe('dopo', () => {
  test.use({ at: '2031-09-01T08:00:00Z' })
  test('viaggio finito', async ({ page }) => { await page.goto(open); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bentornati') })
})
test('senza date: il primo giorno, nessun conto alla rovescia', async ({ page, server }) => {
  const S = server.trips[ISL]!
  delete S.items[0]!.data.start; delete S.items[0]!.data.end
  for (const d of S.items) if (d.col === 'days') delete d.data.date
  await page.goto(open)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Viaggio di prova')
  await expect(page.getByRole('link', { name: /Arrivo in città/ })).toBeVisible()
  await expect(page.getByText(/Mancano/)).toHaveCount(0)
})
test('un viaggio vuoto non si rompe', async ({ page, server }) => {
  server.trips[ISL]!.items = [{ col: 'trip', id: 'info', o: 0, data: {} }]
  await page.goto(open)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.goto(`/${ISL}/viaggio`)
  await expect(page.getByRole('button', { name: 'Aggiungi giorno' })).toBeVisible()
})
