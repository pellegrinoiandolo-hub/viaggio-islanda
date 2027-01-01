import { expect, ISL, KEY, lisbon, sent, test, type Server } from './site'
import type { Page } from '@playwright/test'

const place = (s: Server, id = 'places2', trip = ISL) => s.trips[trip]!.items.find((i) => i.col === 'places' && i.id === id)!.data
const open = (page: Page, id = 'places2', trip = ISL) => page.goto(`/${trip}/luoghi/${id}`)
async function edit(page: Page, label: string, value: string) {
  await page.getByRole('button', { name: 'Modifica', exact: true }).click()
  await page.getByLabel(label, { exact: true }).fill(value)
  await page.getByRole('button', { name: 'Fine' }).click()
}
const waiting = (page: Page) => page.getByText(/modific(a|he) in attesa/)

test('una modifica si vede subito e arriva al server', async ({ page, server }) => {
  await open(page)
  await edit(page, 'Nome', 'Cascata nuova')
  await expect(page.getByRole('heading', { level: 1, name: 'Cascata nuova' })).toBeVisible()
  await expect.poll(() => place(server).name).toBe('Cascata nuova')
  expect(sent(server, 'trip_put')[0]).toMatchObject({ p_trip: ISL, p_col: 'places', p_id: 'places2', p_patch: { name: 'Cascata nuova' } })
})

test('senza rete la modifica resta dopo il ricaricamento e parte al ritorno, in ordine', async ({ page, context, server }) => {
  await open(page)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  server.down = true
  await edit(page, 'Nome', 'Primo nome')
  await edit(page, 'Nome', 'Secondo nome')
  await expect(waiting(page)).toHaveText(/2 modifiche in attesa/)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Secondo nome' })).toBeVisible()
  await expect(waiting(page)).toBeVisible()
  expect(place(server).name).toBe('Cascata alta')
  server.down = false
  await context.setOffline(true); await context.setOffline(false)
  await expect(waiting(page)).toBeHidden()
  expect(sent(server, 'trip_put').map((c) => c.p_patch.name)).toEqual(['Primo nome', 'Secondo nome'])
  await expect(page.getByRole('heading', { level: 1, name: 'Secondo nome' })).toBeVisible()
})

test('una lettura lenta non annulla una modifica fatta intanto', async ({ page, server }) => {
  await open(page)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  server.slow = 1500
  const before = sent(server, 'trip_state').length
  await page.evaluate(() => dispatchEvent(new Event('online')))
  await expect.poll(() => sent(server, 'trip_state').length).toBe(before + 1)
  await edit(page, 'Nome', 'Nome appena scritto')
  await expect.poll(() => sent(server, 'trip_state').length, { timeout: 8000 }).toBeGreaterThan(before + 1)
  await expect(page.getByRole('heading', { level: 1, name: 'Nome appena scritto' })).toBeVisible()
  expect(place(server).name).toBe('Nome appena scritto')
})

test('se la risposta si perde a metà coda, riparte da lì senza cambiare ordine', async ({ page, context, server }) => {
  await open(page)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  server.down = true
  for (const n of ['Uno', 'Due', 'Tre']) await edit(page, 'Nome', n)
  server.down = false; server.lost = 'trip_put'
  await context.setOffline(true); await context.setOffline(false)
  await expect.poll(() => sent(server, 'trip_put').map((c) => c.p_patch.name)).toEqual(['Uno', 'Uno', 'Due', 'Tre']) // riprova da sola
  await expect(waiting(page)).toBeHidden()
  expect(place(server).name).toBe('Tre')
})

test('un errore del server toglie dalla coda solo quella modifica e lo dice', async ({ page, context, server }) => {
  await open(page)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  server.down = true
  await edit(page, 'Nome', 'Rifiutato')
  await page.getByRole('button', { name: 'Segna come visto' }).click()
  server.down = false; server.fail = 'Rifiutato'
  await context.setOffline(true); await context.setOffline(false)
  await expect(page.getByRole('status')).toContainText('non è stata salvata')
  await expect(page.getByRole('heading', { level: 1, name: 'Cascata alta' })).toBeVisible()
  expect(place(server)).toMatchObject({ name: 'Cascata alta', seen: true })
  await expect(waiting(page)).toBeHidden()
})

test('memoria del telefono piena: avvisa e non finge di aver salvato', async ({ page, server }) => {
  await open(page)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  server.down = true
  await page.evaluate(() => { IDBObjectStore.prototype.add = () => { throw new DOMException('pieno', 'QuotaExceededError') } })
  await edit(page, 'Nome', 'Perso')
  await expect(page.getByRole('status')).toContainText('Memoria del telefono piena')
  await expect(page.getByRole('heading', { level: 1, name: 'Cascata alta' })).toBeVisible()
})

test('due viaggi non si mescolano', async ({ page, server }) => {
  server.trips.lisbona = lisbon()
  await open(page, 'places1', 'lisbona')
  await edit(page, 'Nome', 'Torre nuova')
  await expect.poll(() => place(server, 'places1', 'lisbona').name).toBe('Torre nuova')
  expect(place(server, 'places1').name).toBe('Città')
  await open(page, 'places1')
  await expect(page.getByRole('heading', { level: 1, name: 'Città' })).toBeVisible()
})

test('eliminare si può annullare, voti compresi', async ({ page, server }) => {
  server.trips[ISL]!.votes.push({ col: 'hikes', item: 'hikes1', member: 'Bruno' })
  await page.goto(`/${ISL}/escursioni/hikes1`)
  await page.getByRole('button', { name: 'Modifica', exact: true }).click()
  await page.getByRole('button', { name: 'Elimina' }).click()
  await page.getByRole('button', { name: 'Tocca di nuovo per eliminare' }).click()
  await expect.poll(() => server.trips[ISL]!.items.some((i) => i.id === 'hikes1')).toBe(false)
  await page.getByRole('button', { name: 'Annulla' }).click()
  await expect.poll(() => server.trips[ISL]!.items.find((i) => i.id === 'hikes1')).toMatchObject({ o: 1, data: { name: 'Sentiero', km: 7 } })
  await expect.poll(() => server.trips[ISL]!.votes).toEqual([{ col: 'hikes', item: 'hikes1', member: 'Bruno' }])
})

test.describe('ingresso', () => {
  test.use({ inside: false })
  test('codice sbagliato, senza rete, poi giusto: il nome prende il posto del segnaposto', async ({ page, server }) => {
    await page.goto('/')
    await page.getByLabel('Codice del gruppo').fill('sbagliato')
    await page.getByLabel('Il tuo nome').fill('Carla')
    await page.getByRole('button', { name: 'Entra' }).click()
    await expect(page.getByRole('alert')).toContainText('Codice non riconosciuto')
    server.down = true
    await page.getByLabel('Codice del gruppo').fill(' PROVA ')
    await page.getByRole('button', { name: 'Entra' }).click()
    await expect(page.getByRole('alert')).toContainText('Non riesco a collegarmi')
    server.down = false
    await page.getByRole('button', { name: 'Entra' }).click()
    await expect(page).toHaveURL(new RegExp(`/${ISL}/oggi`))
    await expect.poll(() => server.trips[ISL]!.items[0]!.data.members).toBe('Anna\nBruno\nCarla')
  })

  test('dal vecchio sito: entra senza codice e invia prima le modifiche in attesa', async ({ page, server }) => {
    await page.addInitScript((k) => {
      if (sessionStorage.getItem('x')) return
      sessionStorage.setItem('x', '1')
      localStorage.setItem('isl-k', k); localStorage.setItem('isl-me', 'Bruno'); localStorage.setItem('isl-state', '{}')
      localStorage.setItem('isl-out', JSON.stringify([['put_item', { p_col: 'places', p_id: 'places2', p_patch: { name: 'Dal vecchio' }, p_o: null }], ['set_vote', { p_col: 'hikes', p_item: 'hikes1', p_member: 'Bruno', p_on: true }]]))
    }, KEY)
    server.down = true
    await page.goto('/')
    await expect(page.getByText(/2 modifiche in attesa/)).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('isl-state'))).toBe('{}')
    server.down = false
    await page.reload()
    await expect.poll(() => sent(server, 'trip_state').length).toBeGreaterThan(0)
    await open(page)
    await expect(page.getByRole('heading', { level: 1, name: 'Dal vecchio' })).toBeVisible()
    const fns = server.calls.map((c) => c.fn)
    expect(fns.slice(0, 2)).toEqual(['put_item', 'set_vote'])
    expect(server.trips[ISL]!.votes).toHaveLength(1)
    await expect.poll(() => page.evaluate(() => [localStorage.getItem('isl-out'), localStorage.getItem('isl-state')])).toEqual([null, null])
  })

  test('dal vecchio sito, prima apertura senza rete: il piano si vede subito', async ({ page, server }) => {
    await page.addInitScript(([k, state]) => {
      if (sessionStorage.getItem('x')) return
      sessionStorage.setItem('x', '1'); localStorage.setItem('isl-k', k!); localStorage.setItem('isl-state', state!); localStorage.setItem('isl-sync', '1900000000000')
    }, [KEY, JSON.stringify(server.trips[ISL])])
    server.down = true; await page.goto(`/luoghi#places2`)
    await expect(page.getByRole('heading', { level: 1, name: 'Cascata alta' })).toBeVisible()
    server.down = false; server.trips[ISL]!.items.find((i) => i.id === 'places2')!.data.name = 'Dal server'; await page.evaluate(() => dispatchEvent(new Event('online')))
    await expect(page.getByRole('heading', { level: 1, name: 'Dal server' })).toBeVisible()
  })

  test('uscire toglie il codice dal telefono', async ({ page }) => {
    await page.addInitScript((k) => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('isl-k', k) } }, KEY)
    await page.goto('/')
    await page.getByRole('button', { name: /Viaggio di prova/ }).first().click()
    await page.getByRole('button', { name: 'Esci' }).click()
    await expect(page.getByLabel('Codice del gruppo')).toBeVisible()
    await page.reload()
    await expect(page.getByLabel('Codice del gruppo')).toBeVisible()
  })
})
