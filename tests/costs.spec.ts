import { execFileSync } from 'node:child_process'
import { settle } from '../src/core/costs'
import { expect, ISL, test, type Server } from './site'

const trip = { members: ['Anna', 'Bruno', 'Carla'], rate: 150, currency: 'ISK' }
const c = (x: object) => ({ id: JSON.stringify(x), o: 0, ...x })
const sums = (xs: [string, number][]) => Object.fromEntries(xs.map(([m, v]) => [m, Math.round(v * 100) / 100]))

test('conti: parti uguali, divisione tra alcuni, valuta col cambio', () => {
  const s = settle([c({ amount: 90, payer: 'Anna' }), c({ amount: 3000, cur: 'ISK', payer: 'Bruno', split: 'Anna\nBruno' })], trip)
  expect(s.tot).toBe(110)
  expect(sums(s.bal)).toEqual({ Anna: 50, Bruno: -20, Carla: -30 })
  expect(s.odd).toEqual([])
})
test('100 € in tre: i pagamenti proposti pareggiano, e meno di mezzo euro è pari', () => {
  const s = settle([c({ amount: 100, payer: 'Anna' }), c({ amount: 10, payer: 'Carla', split: 'Bruno' })], trip), left = Object.fromEntries(s.bal)
  for (const [a, b, x] of s.moves) { left[a]! += x; left[b]! -= x }
  for (const v of Object.values(left)) expect(Math.abs(v)).toBeLessThan(0.5)
  expect(settle([c({ amount: 1, payer: 'Anna' })], trip).moves).toEqual([])
})
test('spese che non si possono contare: nel totale se si può, mai nei saldi, e segnalate', () => {
  const gone = c({ amount: 60, payer: 'Dario' }), nobody = c({ amount: 30 }), old = c({ amount: 30, payer: 'Anna', split: 'Anna\nDario' }), usd = c({ amount: 5, cur: 'USD', payer: 'Anna' })
  const s = settle([gone, nobody, old, usd, c({ amount: 30, payer: 'Anna' })], trip)
  expect(s.tot).toBe(150)
  expect(s.odd.map((x) => x.id)).toEqual([gone, nobody, old, usd].map((x) => x.id))
  expect(sums(s.bal)).toEqual({ Anna: 20, Bruno: -10, Carla: -10 })
})
test('importi strani, senza cambio o senza partecipanti: mai NaN o infinito', () => {
  for (const t of [trip, { members: [], rate: 0 }, { members: ['Anna'] }]) {
    const s = settle([c({ payer: 'Anna' }), c({ amount: '12,50', payer: 'Anna' }), c({ amount: 0, payer: 'Anna' }), c({ amount: 'boh', payer: 'Anna' }), c({ amount: 100, cur: 'ISK', payer: 'Anna' })], t)
    for (const n of [s.tot, ...s.bal.map((b) => b[1]), ...s.moves.map((m) => m[2])]) expect(Number.isFinite(n)).toBe(true)
    expect(s.tot).toBeCloseTo(t.rate ? 12.5 + 100 / 150 : 12.5)
  }
})

const costs = (s: Server) => s.trips[ISL]!.items.filter((i) => i.col === 'costs')
test('pagina Spese: totale, la mia parte, chi deve dare a chi, categorie e date', async ({ page }) => {
  await page.goto('/spese')
  await expect(page).toHaveURL(`/${ISL}/spese`)
  const main = page.getByRole('main')
  await expect(main.getByText('320 €')).toBeVisible()
  await expect(main).toContainText('110 €la tua parte su 1000 €')
  await expect(main.getByRole('list', { name: 'Da dare' }).getByRole('listitem')).toHaveText(['Amico 3 dà 100 € ad Anna', 'Bruno dà 90 € ad Anna'])
  await expect(main.getByRole('region', { name: 'Per categoria' })).toContainText('Auto300 €Cibo20 €')
  await expect(main.getByRole('heading', { level: 2, name: /agosto/ })).toHaveText(['Sabato 2 agosto', 'Venerdì 1 agosto'])
  await expect(main.getByRole('link', { name: /Cena/ }).locator('xpath=..')).toContainText('3000 ISK')
})
test.describe('durante il viaggio', () => {
  test.use({ at: '2031-08-02T10:00:00Z' })
  test('spesa nuova: già di oggi, in euro e pagata da me; la virgola vale', async ({ page, server }) => {
    await page.goto(`/${ISL}/spese`)
    await page.getByRole('button', { name: 'Aggiungi spesa' }).click()
    await expect(page.getByLabel('Data')).toHaveValue('2031-08-02'); await expect(page.getByLabel('Valuta')).toHaveValue('EUR'); await expect(page.getByLabel('Pagato da')).toHaveValue('Anna')
    await page.getByLabel('Descrizione').fill('Gelato'); await page.getByLabel('Importo').fill('12,50')
    await page.getByRole('group', { name: /Diviso tra/ }).getByLabel('Anna').check(); await page.getByRole('group', { name: /Diviso tra/ }).getByLabel('Bruno').check()
    await page.getByRole('button', { name: 'Fine' }).click()
    await expect(page.getByText('332,50 €')).toBeVisible()
    await expect.poll(() => costs(server).at(-1)!.data).toEqual({ desc: 'Gelato', amount: 12.5, cur: 'EUR', date: '2031-08-02', payer: 'Anna', split: 'Anna\nBruno' })
  })
})
test('una spesa di chi non c\'è più è segnalata, con il modo di sistemarla', async ({ page, server }) => {
  costs(server)[0]!.data.payer = 'Dario'
  await page.goto(`/${ISL}/spese`)
  const odd = page.getByRole('region', { name: 'Da sistemare' })
  await expect(odd).toContainText('non entra nei saldi')
  await odd.getByRole('link', { name: /Auto/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Auto' })).toBeVisible()
})
test('file Excel con tre fogli', async ({ page }) => {
  await page.goto(`/${ISL}/spese`)
  const got = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Esporta in Excel' }).click()
  const d = await got, f = await d.path()
  expect(d.suggestedFilename()).toBe('Spese Viaggio di prova.xlsx')
  const part = (p: string) => execFileSync('unzip', ['-p', f, p]).toString()
  expect([...part('xl/workbook.xml').matchAll(/<sheet [^>]*name="([^"]+)"/g)].map((m) => m[1])).toEqual(['Spese', 'Saldi', 'Da dare'])
  expect(part('xl/sharedStrings.xml')).toContain('Cena')
})
