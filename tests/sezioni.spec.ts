import type { Page } from '@playwright/test'
import { expect, ISL, lisbon, test, type Server } from './site'

const sections = async (page: Page, trip = ISL) => { await page.goto(`/${trip}/oggi`); await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); await page.locator('.trip').filter({ visible: true }).click(); await page.getByText('Sezioni', { exact: true }).click(); return page.locator('details', { has: page.getByText('Sezioni', { exact: true }) }) }
const items = (s: Server, col: string, trip = ISL) => s.trips[trip]!.items.filter((i) => i.col === col)
const terme = (s: Server, data = {}, trip = ISL) => s.trips[trip]!.items.push({ col: 'sections', id: 'terme', o: 1, data: { title: 'Terme', one: 'terma', icon: 'waves', space: 'viaggio', has: 'photo\nplace\nvotes\nprice\ndone', ...data } },
  { col: 'x-terme', id: 'v1', o: 1, data: { name: 'Pozza calda', price: '30 €', lat: 64.1, lon: -20.5, done: true } }, { col: 'x-terme', id: 'v2', o: 2, data: { name: 'Pozza fredda' } })

test('crea una sezione: menu, voce, voto, ricerca e mappa', async ({ page, server }) => {
  const d = await sections(page); await d.getByRole('button', { name: 'Crea una sezione' }).click(); const f = d.getByRole('group', { name: 'Sezione nuova' })
  await f.getByRole('button', { name: 'Crea', exact: true }).click(); await expect(f.getByRole('alert')).toContainText('nome'); expect(items(server, 'sections')).toEqual([])
  await f.getByLabel('Nome della sezione').fill('Terme'); await f.getByLabel('Una voce si chiama').fill('terma'); await f.getByLabel('Dove sta nel menu').selectOption('Viaggio'); await f.getByRole('radio', { name: 'Onde' }).check()
  for (const x of ['Foto', 'Posizione', 'Voti', 'Prezzo']) await f.getByLabel(x, { exact: true }).check()
  await f.getByRole('button', { name: 'Crea', exact: true }).click(); await expect(page).toHaveURL(new RegExp(`/${ISL}/x-`)); await expect(page.getByRole('heading', { level: 1, name: 'Terme' })).toBeVisible()
  await expect.poll(() => items(server, 'sections')[0]?.data).toEqual({ title: 'Terme', one: 'terma', icon: 'waves', space: 'viaggio', has: 'photo\nplace\nvotes\nprice' }); const id = items(server, 'sections')[0]!.id
  await page.getByRole('button', { name: 'Aggiungi terma' }).click(); const m = page.getByRole('dialog')
  await m.getByLabel('Nome').fill('Pozza calda'); await m.getByLabel('Prezzo').fill('circa 30 €'); await m.getByLabel('Latitudine').fill('64,1'); await m.getByLabel('Longitudine').fill('-20,5'); await m.getByRole('button', { name: 'Fine' }).click()
  await page.getByRole('link', { name: /Pozza calda/ }).click(); await expect(page.getByText('circa 30 €')).toBeVisible(); await expect(page.getByRole('link', { name: 'Portami lì' })).toBeVisible(); await page.getByRole('button', { name: /Mi piace/ }).click()
  await expect.poll(() => server.trips[ISL]!.votes).toEqual([{ col: 'x-' + id, item: items(server, 'x-' + id)[0]!.id, member: 'Anna' }])
  await page.keyboard.press('/'); await page.getByRole('searchbox').fill('pozza'); await expect(page.getByRole('dialog').getByRole('link', { name: /Pozza calda/ })).toBeVisible(); await page.keyboard.press('Escape')
  await page.goto(`/${ISL}/mappa`); await expect(page.getByRole('button', { name: 'Terme', exact: true })).toHaveAttribute('aria-pressed', 'true'); await page.getByRole('region', { name: 'Mappa del viaggio' }).getByRole('button', { name: 'Pozza calda' }).click(); await expect(page).toHaveURL(new RegExp(`/x-${id}/`))
  await page.goto(`/${ISL}/spese`); await expect(page.getByRole('main')).not.toContainText('Pozza')
})
test('senza rete si crea, si aggiunge, si spunta, si elimina e si annulla; poi arriva tutto', async ({ page, server }) => {
  const d = await sections(page); server.down = true; await d.getByRole('button', { name: 'Crea una sezione' }).click(); const f = d.getByRole('group', { name: 'Sezione nuova' })
  await f.getByLabel('Nome della sezione').fill('Cibo'); await f.getByLabel('Da spuntare').check(); await f.getByRole('button', { name: 'Crea', exact: true }).click()
  await page.getByRole('button', { name: 'Aggiungi voce' }).click(); await page.getByRole('dialog').getByLabel('Nome').fill('Zuppa'); await page.getByRole('dialog').getByRole('button', { name: 'Fine' }).click()
  await page.getByRole('checkbox', { name: /Zuppa/ }).check(); await page.waitForTimeout(200) // il telefono scrive in pochi millesimi: ricaricare prima non è un gesto umano
  await page.reload(); await expect(page.getByRole('checkbox', { name: /Zuppa/ })).toBeChecked()
  await page.getByRole('link', { name: /Zuppa/ }).click(); await page.getByRole('button', { name: 'Modifica' }).click(); await page.getByRole('button', { name: 'Elimina' }).click(); await page.getByRole('button', { name: /Tocca di nuovo/ }).click(); await page.getByRole('button', { name: 'Annulla' }).click(); await expect(page.getByRole('link', { name: /Zuppa/ })).toBeVisible()
  server.down = false; await page.evaluate(() => dispatchEvent(new Event('online')))
  await expect.poll(() => items(server, 'sections').map((i) => items(server, 'x-' + i.id).map((x) => x.data))).toEqual([[{ name: 'Zuppa', done: true }]])
})
test('togliere un campo lo nasconde, rimetterlo lo ritrova', async ({ page, server }) => {
  terme(server); let d = await sections(page); const change = async (on: boolean) => { await d.getByRole('button', { name: 'Modifica Terme' }).click(); const f = d.getByRole('group', { name: 'Terme' }); for (const x of ['Prezzo', 'Posizione', 'Da spuntare']) await f.getByLabel(x).setChecked(on); await f.getByRole('button', { name: 'Salva' }).click() }
  await change(false); await expect.poll(() => items(server, 'sections')[0]!.data.has).toBe('photo\nvotes')
  await page.goto(`/${ISL}/x-terme/v1`); await expect(page.getByRole('heading', { name: 'Pozza calda' })).toBeVisible(); await expect(page.getByText('30 €')).toHaveCount(0); await expect(page.getByRole('link', { name: 'Portami lì' })).toHaveCount(0)
  d = await sections(page); await change(true); await expect.poll(() => items(server, 'sections')[0]!.data.has).toContain('price'); await page.goto(`/${ISL}/x-terme/v1`); await expect(page.getByText('30 €')).toBeVisible()
  expect(items(server, 'x-terme')[0]!.data.price).toBe('30 €')
})
test('archiviare toglie da menu e ricerca; il suo indirizzo lo dice e la riprende, con ciò che è arrivato intanto', async ({ page, server }) => {
  terme(server); const d = await sections(page); await d.getByRole('button', { name: 'Modifica Terme' }).click(); await d.getByRole('button', { name: 'Archivia' }).click(); await expect.poll(() => items(server, 'sections')[0]!.data.archived).toBe(true)
  await page.keyboard.press('Escape'); await page.goto(`/${ISL}/luoghi`); await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); await expect(page.getByRole('link', { name: 'Terme' })).toHaveCount(0)
  await page.keyboard.press('/'); await page.getByRole('searchbox').fill('pozza'); await expect(page.getByText('Niente con «pozza»')).toBeVisible(); await page.keyboard.press('Escape')
  items(server, 'x-terme'); server.trips[ISL]!.items.push({ col: 'x-terme', id: 'v3', o: 3, data: { name: 'Arrivata dopo' } })
  await page.goto(`/${ISL}/x-terme/v1`); await expect(page.getByRole('main')).toContainText('«Terme» è archiviata'); await page.getByRole('button', { name: 'Riprendi la sezione' }).click()
  await expect(page.getByRole('heading', { name: 'Pozza calda' })).toBeVisible(); await page.goto(`/${ISL}/x-terme`); await expect(page.getByText('Arrivata dopo')).toBeVisible()
})
test('valori sconosciuti si ignorano; un nome vuoto non diventa una sezione', async ({ page, server }) => {
  terme(server, { icon: 'boh', space: 'luna', has: 'price\nlaser' }); server.trips[ISL]!.items.push({ col: 'sections', id: 'vuota', o: 2, data: { title: ' ' } })
  await page.goto(`/${ISL}/guida`); await expect(page.getByRole('link', { name: 'Terme' }).filter({ visible: true }).first()).toBeVisible(); await page.goto(`/${ISL}/x-terme/v1`); await expect(page.getByText('30 €')).toBeVisible(); await page.goto(`/${ISL}/x-vuota`); await expect(page.getByRole('main')).toContainText('Non trovo')
})
test('sezioni speciali: si accendono e si spengono, e la destinazione si cambia', async ({ page, server }) => {
  server.trips.lisbona = lisbon(); const d = await sections(page, 'lisbona'); await expect(d.getByLabel('Strade')).toHaveCount(0); await d.getByLabel('Aurora').check(); await expect.poll(() => items(server, 'trip', 'lisbona')[0]!.data.extra).toBe('aurora')
  await d.getByLabel('Aurora').uncheck(); await expect.poll(() => items(server, 'trip', 'lisbona')[0]!.data.extra).toBe('')
  await d.getByLabel('Destinazione').selectOption('Islanda'); await expect(d.getByLabel('Strade')).toBeChecked(); await expect.poll(() => items(server, 'trip', 'lisbona')[0]!.data).toMatchObject({ pack: 'islanda', extra: null })
  await d.getByLabel('Destinazione').selectOption(''); await expect(d.getByLabel('Strade')).toHaveCount(0)
})
test('ordine, e copia in un viaggio che c\'è già con e senza voci', async ({ page, server }) => {
  terme(server); server.trips.lisbona = lisbon(); server.trips[ISL]!.items.push({ col: 'sections', id: 'cibo', o: 2, data: { title: 'Cibo', has: '' } }); const d = await sections(page)
  await d.getByRole('button', { name: 'Modifica Cibo' }).click(); await d.getByRole('button', { name: 'Sposta prima' }).click(); await expect.poll(() => items(server, 'sections').sort((a, b) => a.o - b.o).map((i) => i.id)).toEqual(['cibo', 'terme']); await d.getByRole('button', { name: 'Modifica Cibo' }).click()
  await d.getByRole('button', { name: 'Modifica Terme' }).click(); await d.getByLabel('Copia in un altro viaggio').selectOption({ label: 'Lisbona' }); await d.getByLabel('Anche le voci (2)').check(); await d.getByRole('button', { name: 'Copia', exact: true }).click()
  await expect.poll(() => items(server, 'sections', 'lisbona').length && items(server, 'x-' + items(server, 'sections', 'lisbona')[0]!.id, 'lisbona').map((i) => i.data)).toEqual([{ name: 'Pozza calda', price: '30 €', lat: 64.1, lon: -20.5 }, { name: 'Pozza fredda' }])
  await d.getByLabel('Anche le voci (2)').uncheck(); await d.getByRole('button', { name: 'Copia', exact: true }).click(); await expect.poll(() => items(server, 'sections', 'lisbona').length).toBe(2); expect(server.trips.lisbona.items.filter((i) => i.col.startsWith('x-'))).toHaveLength(2)
})
test('copia in un viaggio nuovo', async ({ page, server }) => {
  terme(server); await sections(page); await page.getByText('Nuovo viaggio').click(); const f = page.getByRole('group', { name: 'Nuovo viaggio' }); await f.getByLabel('Nome del viaggio').fill('Porto'); await f.getByLabel('Copia da un altro viaggio').selectOption({ label: 'Viaggio di prova' })
  await f.getByLabel('Sezione Terme').check(); await f.getByLabel('Anche le voci di Terme (2)').check(); await f.getByRole('button', { name: 'Crea il viaggio' }).click(); await expect(page).toHaveURL(/porto-/)
  await page.getByRole('navigation').getByRole('link', { name: 'Viaggio', exact: true }).click(); await page.getByRole('link', { name: 'Terme' }).filter({ visible: true }).click(); await expect(page.getByText('Pozza calda')).toBeVisible()
})
test('salvare una sezione non annulla ciò che un altro ha cambiato intanto', async ({ page, server }) => {
  terme(server); const d = await sections(page); await d.getByRole('button', { name: 'Modifica Terme' }).click(); const f = d.getByRole('group', { name: /^Terme/ }), s = items(server, 'sections')[0]!
  Object.assign(s.data, { title: 'Terme e spa', has: 'photo\nvotes\nprice\nlink' }); await page.evaluate(() => dispatchEvent(new Event('online'))); await expect(d.getByRole('button', { name: 'Modifica Terme e spa' })).toBeVisible()
  await f.getByRole('radio', { name: 'Montagna' }).check(); await f.getByLabel('Note').check(); await f.getByRole('button', { name: 'Salva' }).click()
  await expect.poll(() => items(server, 'sections')[0]!.data).toMatchObject({ title: 'Terme e spa', icon: 'mountain', has: 'photo\nvotes\nprice\nlink\nnotes' })
})
