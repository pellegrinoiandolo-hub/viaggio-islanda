import type { Page } from '@playwright/test'
import { expect, ISL, lisbon, sent, test, type Server } from './site'

const menu = async (page: Page, name = /Viaggio di prova|Lisbona|Norvegia|Porto/) => { await page.getByRole('button', { name }).filter({ visible: true }).first().click(); return page.getByRole('dialog') }
const open = async (page: Page) => { await page.goto(`/${ISL}/oggi`); await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); const d = await menu(page); await d.getByText('Nuovo viaggio').click(); return d.getByRole('group', { name: 'Nuovo viaggio' }) }
const made = (s: Server) => Object.keys(s.trips).filter((t) => t !== ISL), info = (s: Server, t: string) => s.trips[t]!.items.find((i) => i.id === 'info')!.data

test('crea un viaggio vuoto e lo apre su Oggi', async ({ page, server }) => {
  const f = await open(page)
  await expect(f.getByLabel('Partecipanti (uno per riga)')).toHaveValue('Anna\nBruno\nAmico 3')
  await f.getByLabel('Nome del viaggio').fill('  Città del Capo & Þing!  '); await f.getByLabel('Partenza').fill('2033-05-01'); await f.getByLabel('Rientro').fill('2033-05-09')
  await f.getByRole('button', { name: 'Crea il viaggio' }).click()
  await expect(page).toHaveURL(/\/citta-del-capo-thing-[a-z0-9]{4}\/oggi$/); await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect.poll(() => made(server).length).toBe(1); const id = made(server)[0]!
  expect(info(server, id)).toEqual({ name: 'Città del Capo & Þing!', start: '2033-05-01', end: '2033-05-09', members: 'Anna\nBruno\nAmico 3' }); expect(server.trips[id]!.items).toHaveLength(1)
  await expect((await menu(page, /Città del Capo/)).getByRole('link', { name: /Viaggio di prova/ })).toBeVisible()
  await page.goBack(); await page.goto(`/${id}/strade`); await expect(page.getByRole('main')).toContainText('Non trovo')
})
test('pacchetto e sezioni speciali', async ({ page, server }) => {
  const f = await open(page); await f.getByLabel('Nome del viaggio').fill('Norvegia'); await expect(f.getByLabel('Strade')).toHaveCount(0); await f.getByLabel('Aurora').check()
  await f.getByRole('button', { name: 'Crea il viaggio' }).click(); await expect.poll(() => made(server).length).toBe(1)
  expect(info(server, made(server)[0]!)).toMatchObject({ extra: 'aurora' }); await page.getByRole('navigation').getByRole('link', { name: 'Guida' }).click(); await expect(page.getByRole('link', { name: 'Aurora' }).filter({ visible: true })).toBeVisible()
  const g = await open(page); await g.getByLabel('Nome del viaggio').fill('Ancora Islanda'); await g.getByLabel('Destinazione').selectOption('Islanda'); await expect(g.getByLabel('Strade')).toBeChecked(); await expect(g.getByLabel('Aurora')).toBeChecked()
  await g.getByRole('button', { name: 'Crea il viaggio' }).click(); await expect.poll(() => made(server).length).toBe(2); const id = made(server).find((x) => x.startsWith('ancora'))!
  expect(info(server, id)).toMatchObject({ pack: 'islanda' }); expect(info(server, id)).not.toHaveProperty('extra')
})
test('copia bagaglio senza spunte, consigli e contatti; mai il resto', async ({ page, server }) => {
  Object.assign(server.trips[ISL]!.items.find((i) => i.id === 'pack2')!.data, { done: true })
  const f = await open(page); await f.getByLabel('Nome del viaggio').fill('Porto'); await f.getByLabel('Copia da un altro viaggio').selectOption({ label: 'Viaggio di prova' })
  await f.getByLabel('Bagaglio, senza spunte (4)').check(); await f.getByLabel('Consigli (2)').check(); await expect(f.getByLabel('Contatti (2)')).not.toBeChecked()
  await f.getByRole('button', { name: 'Crea il viaggio' }).click(); await expect.poll(() => made(server).length && server.trips[made(server)[0]!]!.items.length).toBe(7)
  const b = server.trips[made(server)[0]!]!; expect([...new Set(b.items.map((i) => i.col))].sort()).toEqual(['guide', 'pack', 'trip']); expect(b.items.some((i) => 'done' in i.data)).toBe(false); expect([b.votes, b.photos]).toEqual([[], []])
  await page.goto(`/${made(server)[0]}/bagaglio`); await expect(page.getByRole('checkbox', { name: 'Passaporto' })).not.toBeChecked()
  expect(server.trips[ISL]!.items.find((i) => i.id === 'pack2')!.data.done).toBe(true)
})
test('creato senza rete compare subito, resta dopo aver chiuso e arriva intero una volta sola', async ({ page, server }) => {
  const f = await open(page); server.down = true
  await f.getByLabel('Nome del viaggio').fill('Porto'); await f.getByLabel('Copia da un altro viaggio').selectOption({ label: 'Viaggio di prova' }); await f.getByLabel(/^Bagaglio/).check()
  await f.getByRole('button', { name: 'Crea il viaggio' }).click(); await expect(page).toHaveURL(/\/porto-....\/oggi/); await expect(page.getByRole('heading', { level: 1, name: 'Porto' })).toBeVisible()
  await page.reload(); await expect(page.getByRole('heading', { level: 1, name: 'Porto' })).toBeVisible(); await page.goto('/'); await expect(page.getByRole('link', { name: /Porto/ })).toBeVisible()
  server.down = false; await page.evaluate(() => dispatchEvent(new Event('online'))); await expect.poll(() => made(server).length).toBe(1)
  await expect.poll(() => server.trips[made(server)[0]!]!.items.length).toBe(5); expect(sent(server, 'trip_put').at(-1)).toMatchObject({ p_col: 'trip' }); await expect(page.getByRole('link', { name: /Porto/ })).toHaveCount(1)
})
test('telefono pieno: nessun viaggio, e lo dice', async ({ page, server }) => {
  const f = await open(page); await f.getByLabel('Nome del viaggio').fill('Porto')
  await page.evaluate(() => { IDBObjectStore.prototype.add = () => { throw new DOMException('pieno', 'QuotaExceededError') } })
  await f.getByRole('button', { name: 'Crea il viaggio' }).click(); await expect(page.getByRole('status').filter({ hasText: 'viaggio non creato' })).toHaveCount(1)
  await expect(f.getByLabel('Nome del viaggio')).toHaveValue('Porto'); expect(made(server)).toEqual([])
})
test('nome vuoto o date al contrario non si salvano, qui e nei dati del viaggio', async ({ page, server }) => {
  const f = await open(page); await f.getByRole('button', { name: 'Crea il viaggio' }).click(); await expect(f.getByRole('alert')).toContainText('nome')
  await f.getByLabel('Nome del viaggio').fill('Porto'); await f.getByLabel('Partenza').fill('2033-05-09'); await f.getByLabel('Rientro').fill('2033-05-01'); await f.getByRole('button', { name: 'Crea il viaggio' }).click()
  await expect(f.getByRole('alert')).toContainText('rientro'); expect(made(server)).toEqual([])
  await page.getByText('Dati del viaggio').click(); const d = page.locator('details', { hasText: 'Dati del viaggio' })
  await d.getByLabel('Partenza').fill('2031-09-10'); await d.getByLabel('Nome del viaggio').fill(''); await d.getByLabel('Budget a persona €').focus()
  await expect(d.getByRole('alert').first()).toContainText('rientro'); await expect(d.getByLabel('Partenza')).toHaveValue('2031-09-10'); expect(info(server, ISL)).toMatchObject({ start: '2031-08-01', name: 'Viaggio di prova' })
  await d.getByLabel('Rientro').fill('2031-09-20'); await d.getByLabel('Budget a persona €').focus(); await expect.poll(() => info(server, ISL)).toMatchObject({ start: '2031-09-10', end: '2031-09-20', name: 'Viaggio di prova' })
})
test('archivia, annulla, ritrova in Archiviati; senza viaggi aperti la pagina iniziale non è vuota', async ({ page, server }) => {
  server.trips.lisbona = lisbon(); await page.goto('/lisbona/oggi'); let d = await menu(page)
  await d.getByText('Dati del viaggio').click(); await d.getByRole('button', { name: 'Archivia il viaggio' }).click(); await expect.poll(() => info(server, 'lisbona').archived).toBe(true)
  await page.getByRole('button', { name: 'Annulla' }).click(); await expect.poll(() => info(server, 'lisbona').archived).toBe(false)
  await d.getByRole('button', { name: 'Archivia il viaggio' }).click(); await expect(d.getByText('Archiviati (1)')).toBeVisible(); await expect(d.getByRole('button', { name: 'Riprendi il viaggio' })).toBeVisible()
  await expect(page).toHaveURL('/lisbona/oggi'); await expect.poll(() => info(server, 'lisbona').archived).toBe(true)
  await page.goto('/'); await expect(page).toHaveURL(`/${ISL}/oggi`)
  info(server, ISL).archived = true; await page.evaluate(() => dispatchEvent(new Event('online'))); d = await menu(page); await expect(d.getByText('Archiviati (2)')).toBeVisible(); await page.goto('/')
  await expect(page.getByRole('heading', { name: 'I nostri viaggi' })).toBeVisible(); await expect(page.getByText('Nuovo viaggio')).toBeVisible()
  await page.getByText('Archiviati (2)').click(); await page.getByRole('link', { name: /Lisbona/ }).click(); await expect(page).toHaveURL('/lisbona/oggi')
  d = await menu(page); await d.getByText('Dati del viaggio').click(); await d.getByRole('button', { name: 'Riprendi il viaggio' }).click(); await expect.poll(() => info(server, 'lisbona').archived).toBe(false)
})
test('nessun viaggio: se ne crea uno dalla pagina iniziale', async ({ page, server }) => {
  delete server.trips[ISL]; await page.goto('/'); await page.getByText('Nuovo viaggio').click(); await page.getByLabel('Nome del viaggio').fill('Porto'); await page.getByRole('button', { name: 'Crea il viaggio' }).click()
  await expect(page).toHaveURL(/\/porto-....\/oggi/); await expect.poll(() => made(server).length).toBe(1)
})
test('colore e copertina: in Oggi e nell\'elenco', async ({ page, server }) => {
  server.trips.lisbona = lisbon(); server.trips[ISL]!.photos = [{ id: 'f1', path: 'cartella/a.jpg', col: '', item: '', label: 'Al porto', by: 'Anna', cap: '', day: null }, { id: 'f2', path: 'cartella/scontrino.jpg', col: 'costs', item: 'costs1', label: 'Auto', by: 'Anna', cap: '', day: null }]
  await page.goto(`/${ISL}/oggi`); const d = await menu(page); await d.getByText('Dati del viaggio').click()
  await d.getByRole('radio', { name: 'Mare' }).check(); await expect(d.getByRole('radio', { name: 'Auto', exact: true })).toHaveCount(0); await d.getByRole('radio', { name: 'Al porto' }).check()
  await expect.poll(() => info(server, ISL)).toMatchObject({ color: '#1b5c74', cover: 'foto:cartella/a.jpg' })
  await expect(d.getByRole('link', { name: /Viaggio di prova/ }).locator('img')).toHaveAttribute('src', /cartella\/a\.jpg/)
  await page.keyboard.press('Escape'); await expect(page.locator('.hero img')).toHaveAttribute('src', /cartella\/a\.jpg/); expect(await page.locator('.hero').evaluate((e) => (e as HTMLElement).style.getPropertyValue('--t'))).toBe('#1b5c74')
})
test('un colore o una copertina inventati si ignorano', async ({ page, server }) => {
  Object.assign(info(server, ISL), { color: 'url(https://example.org)', cover: 'https://example.org/x.jpg' }); await page.goto(`/${ISL}/oggi`)
  expect(await page.locator('.hero').evaluate((e) => (e as HTMLElement).style.getPropertyValue('--t'))).toBe('#7a2f2a'); await expect(page.locator('.hero img')).toHaveAttribute('src', '/img/p01.jpg')
})
test('cambiando viaggio da cui copiare, una risposta in ritardo non prende il posto di quello scelto', async ({ page, context, server }) => {
  server.trips.lisbona = lisbon(); server.trips.lisbona.items.push({ col: 'pack', id: 'solo', o: 1, data: { item: 'Solo Lisbona' } })
  await page.goto(`/${ISL}/oggi`); await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); await page.locator('.trip').filter({ visible: true }).click(); await page.getByText('Nuovo viaggio').click(); const f = page.getByRole('group', { name: 'Nuovo viaggio' })
  await expect(f.getByLabel(/Numero di emergenza/)).toBeVisible()
  await context.route(/rpc\/trip_state/, async (r) => { if (r.request().postDataJSON().p_trip === 'lisbona') await new Promise((z) => setTimeout(z, 1200)); return r.fallback() })
  await f.getByLabel('Copia da un altro viaggio').selectOption({ label: 'Lisbona' }); await f.getByLabel('Copia da un altro viaggio').selectOption({ label: 'Viaggio di prova' })
  await expect(f.getByLabel(/^Bagaglio/)).toBeVisible(); const was = await f.getByText(/^Bagaglio/).textContent(); await page.waitForTimeout(1600); await expect(f.getByText(/^Bagaglio/)).toHaveText(was!)
})
