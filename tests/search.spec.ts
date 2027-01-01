import { search } from '../src/core/search'
import type { Section } from '../src/core/types'
import { expect, ISL, test } from './site'

test('ordine dei risultati: nomi che iniziano così, nomi che lo contengono, testi; tutte le parole devono esserci', () => {
  const s: Section = { id: 'p', space: 'viaggio', title: 'P', path: 'p', label: (i) => String(i.name), fields: [{ k: 'name', label: '', type: 'text' }, { k: 'desc', label: '', type: 'area' }, { k: 'img', label: '', type: 'text', form: true }, { k: 'link', label: '', type: 'url' }] }
  const all = [{ id: '1', o: 1, name: 'Faro', desc: 'x'.repeat(300) + '\nVicino alla Jökulsárlón, da vedere' }, { id: '2', o: 2, name: 'Laguna Jökulsárlón' }, { id: '3', o: 3, name: 'Jökulsárlón' }, { id: '4', o: 4, name: 'Altro', img: 'img/jokulsarlon.jpg', link: 'https://jokulsarlon.is' }]
  const ids = (q: string) => search(q, [s], () => all).map((r) => r.i.id)
  expect(ids('JOKULSARLON')).toEqual(['3', '2', '1'])
  expect(ids('vedere jokul')).toEqual(['1'])
  expect(ids('  ')).toEqual([]); expect(ids('a')).toEqual([])
  expect(search('jokul', [s], () => all)[2]!.where).toBe('Vicino alla Jökulsárlón, da vedere')
  expect(search('jokul', [s], () => all)[0]!.where).toBe('')
})
test('cerca in tutte le sezioni, apre una voce e Indietro torna dov\'ero; anche senza rete', async ({ page, server }) => {
  await page.goto(`/${ISL}/spese`); await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  server.down = true; await page.evaluate(() => dispatchEvent(new Event('offline')))
  await page.keyboard.press('/')
  const box = page.getByRole('dialog', { name: 'Cerca' }), input = box.getByRole('searchbox')
  await expect(input).toBeFocused()
  await input.fill('citta')
  await expect(box.getByRole('heading')).toContainText(['Cerca', 'Giorni', 'Luoghi', 'Idee'])
  await expect(box.getByRole('link', { name: /Bagno caldo/ })).toContainText('Vicino alla città')
  await box.getByRole('link', { name: /^Città/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Città' })).toBeVisible(); await expect(box).toHaveCount(0)
  await page.goBack(); await expect(page).toHaveURL(/\/spese$/)
})
test('i risultati dei giorni e del diario aprono quel giorno; niente risultati lo dice', async ({ page }) => {
  await page.goto(`/${ISL}/oggi`)
  const find = async (q: string) => { await page.getByRole('button', { name: 'Cerca' }).first().click(); await page.getByRole('searchbox').fill(q) }
  await find('giacca')
  await page.getByRole('dialog').getByRole('link', { name: /Le cascate/ }).click(); await expect(page).toHaveURL(/viaggio\?g=2$/)
  await find('felici')
  await page.getByRole('dialog').getByRole('link', { name: /Arrivati/ }).click(); await expect(page).toHaveURL(/diario\?g=1$/)
  await find('zzzz'); await expect(page.getByRole('dialog')).toContainText('Niente con «zzzz»')
})
test('in un campo di testo la barra scrive una barra', async ({ page }) => {
  await page.goto(`/${ISL}/diario`)
  await page.getByLabel('Nuova nota').click(); await page.keyboard.type('a/b')
  await expect(page.getByLabel('Nuova nota')).toHaveValue('a/b'); await expect(page.getByRole('dialog')).toHaveCount(0)
})
for (const w of [390, 1280]) test.describe(`tasto + a ${w} px`, () => {
  test.use({ at: '2031-08-02T10:00:00Z' })
  test('spesa, idea, nota e foto in un tocco', async ({ page, server }) => {
    await page.setViewportSize({ width: w, height: 844 })
    await page.goto(`/${ISL}/oggi`)
    const plus = () => page.getByRole('button', { name: 'Aggiungi', exact: true }).filter({ visible: true }).click(), box = page.getByRole('dialog')
    await plus(); await box.getByRole('button', { name: 'Spesa' }).click()
    await box.getByLabel('Descrizione').fill('Pane'); await box.getByRole('button', { name: 'Fine' }).click()
    await expect(box).toHaveCount(0); await expect(page).toHaveURL(/\/oggi$/)
    await plus(); await box.getByRole('button', { name: 'Idea' }).click()
    await box.getByLabel('Idea').fill('Sauna'); await page.goBack()
    await expect(box).toHaveCount(0); await expect(page).toHaveURL(/\/oggi$/)
    await expect.poll(() => server.trips[ISL]!.items.slice(-2).map((i) => i.data.desc ?? i.data.text)).toEqual(['Pane', 'Sauna'])
    await plus(); await box.locator('input[type=file]').setInputFiles('public/img/p02.jpg')
    await expect.poll(() => server.trips[ISL]!.photos[0]).toMatchObject({ col: 'days', item: 'days2' })
    await expect(box).toContainText('Foto aggiunta')
    await box.getByRole('link', { name: 'Nota di oggi' }).click()
    await expect(page).toHaveURL(/\/diario/); await expect(page.getByLabel('Nuova nota')).toBeFocused()
  })
  test('in alto niente si copre: emergenza, cerca e aggiungi', async ({ page, server }) => {
    server.trips[ISL]!.items[0]!.data.name = 'Un viaggio con il nome davvero lunghissimo'
    await page.setViewportSize({ width: w === 390 ? 320 : w, height: 800 }); await page.goto(`/${ISL}/oggi`)
    const all = [page.getByRole('link', { name: 'Emergenza 112' }), page.getByRole('button', { name: 'Cerca' }).filter({ visible: true }), page.getByRole('button', { name: 'Aggiungi', exact: true }).filter({ visible: true }), page.getByRole('button', { name: /Un viaggio/ }).filter({ visible: true })]
    const bs = await Promise.all(all.map(async (l) => (await l.boundingBox())!))
    bs.forEach((a, i) => { expect(a.height).toBeGreaterThanOrEqual(44); expect(a.width).toBeGreaterThanOrEqual(44); bs.slice(i + 1).forEach((b) => expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true)) })
  })
})
