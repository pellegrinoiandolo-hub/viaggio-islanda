/* Guasti trovati dalla revisione della tappa 1: ognuno ha la sua prova. */
import { readFileSync } from 'node:fs'
import { expect, ISL, lisbon, sent, test, type Server } from './site'
import type { Page } from '@playwright/test'

const row = (s: Server, id: string, trip = ISL) => s.trips[trip]!.items.find((i) => i.id === id)
const change = (page: Page) => page.getByRole('button', { name: 'Modifica', exact: true }).click()
const wake = (page: Page) => page.evaluate(() => dispatchEvent(new Event('online')))
const h1 = (page: Page, name: string) => expect(page.getByRole('heading', { level: 1, name })).toBeVisible()

test('il tasto Indietro chiude il modulo e salva quello che si stava scrivendo', async ({ page, server }) => {
  await page.goto(`/${ISL}/luoghi`)
  await page.getByRole('link', { name: /Cascata alta/ }).click()
  await change(page)
  await page.getByLabel('Descrizione').fill('Testo lungo appena scritto')
  await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await h1(page, 'Cascata alta')
  await expect.poll(() => row(server, 'places2')!.data.desc).toBe('Testo lungo appena scritto')
  await change(page); await page.getByRole('button', { name: 'Fine' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goBack()
  await h1(page, 'Luoghi') // una finestra chiusa non lascia un passo in più nella cronologia
})
test('una voce nuova chiusa con Indietro e vuota sparisce; dopo Elimina, Indietro non torna sulla voce', async ({ page, server }) => {
  await page.goto(`/${ISL}/luoghi`)
  await page.getByRole('button', { name: 'Aggiungi luogo' }).click()
  await expect(page.getByRole('dialog', { name: 'Aggiungi luogo' })).toBeVisible()
  await page.goBack()
  await expect.poll(() => server.trips[ISL]!.items.filter((i) => i.col === 'places').length).toBe(6)
  await page.getByRole('link', { name: /Lontano/ }).click()
  await change(page)
  await page.getByRole('button', { name: 'Elimina' }).click(); await page.getByRole('button', { name: 'Tocca di nuovo per eliminare' }).click()
  await h1(page, 'Luoghi')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goBack(); await h1(page, 'Luoghi')
})
test('il modulo del giorno resta sul suo giorno se l\'ordine cambia', async ({ page, server }) => {
  await page.goto(`/${ISL}/viaggio?g=3`)
  await page.getByRole('button', { name: 'Modifica il giorno' }).click()
  row(server, 'days3')!.o = 0
  await wake(page)
  await expect(page.getByRole('dialog', { name: 'Rientro' })).toBeVisible()
  await page.waitForTimeout(500)
  await page.getByLabel('Note').fill('Solo per il rientro')
  await page.getByRole('button', { name: 'Sposta dopo' }).click()
  await expect(page.getByLabel('Titolo del giorno')).toHaveValue('Rientro')
  await page.getByRole('button', { name: 'Fine' }).click()
  await expect.poll(() => row(server, 'days3')!.data.notes).toBe('Solo per il rientro')
  expect(row(server, 'days1')!.data.notes).toBeUndefined()
})
test('Aggiungi giorno apre il suo modulo e poi il giorno nuovo, anche se è il primo', async ({ page, server }) => {
  for (const empty of [false, true]) {
    if (empty) server.trips[ISL]!.items = server.trips[ISL]!.items.filter((i) => i.col !== 'days')
    await page.goto(`/${ISL}/viaggio`)
    await page.getByRole('button', { name: 'Aggiungi giorno' }).click()
    await page.getByLabel('Titolo del giorno').fill('Giorno in più')
    await page.getByRole('button', { name: 'Fine' }).click()
    await h1(page, 'Giorno in più')
  }
})
test('una riga che non si riesce a togliere dalla coda non viene rispedita all\'infinito', async ({ page, server }) => {
  await page.goto(`/${ISL}/luoghi/places2`); await h1(page, 'Cascata alta')
  await page.evaluate(() => { IDBObjectStore.prototype.delete = () => { throw new DOMException('no', 'UnknownError') } })
  await page.getByRole('button', { name: 'Segna come visto' }).click()
  await page.waitForTimeout(1500)
  expect(sent(server, 'trip_put').length).toBe(1)
})
test('se la coda non si legge, la modifica in attesa resta sullo schermo', async ({ page, server }) => {
  await page.goto(`/${ISL}/luoghi/places2`); await h1(page, 'Cascata alta')
  server.down = true
  await change(page); await page.getByLabel('Nome', { exact: true }).fill('In attesa'); await page.getByRole('button', { name: 'Fine' }).click()
  await expect(page.getByText(/1 modifica in attesa/)).toBeVisible()
  await page.evaluate(() => { const f = IDBObjectStore.prototype.getAll; (window as any).fix = () => { IDBObjectStore.prototype.getAll = f }; IDBObjectStore.prototype.getAll = () => { throw new DOMException('Connection to Indexed Database server lost', 'UnknownError') } })
  server.down = false
  await wake(page); await page.waitForTimeout(800)
  await h1(page, 'In attesa'); await expect(page.getByText(/1 modifica in attesa/)).toBeVisible()
  await page.evaluate(() => (window as any).fix()); await wake(page)
  await expect.poll(() => row(server, 'places2')!.data.name).toBe('In attesa')
})
test('memoria piena: una modifica nuova non sorpassa quelle in attesa', async ({ page, server }) => {
  await page.goto(`/${ISL}/luoghi/places2`); await h1(page, 'Cascata alta')
  server.down = true
  const name = async (n: string) => { await change(page); await page.getByLabel('Nome', { exact: true }).fill(n); await page.getByRole('button', { name: 'Fine' }).click(); await expect(page.getByRole('dialog')).toHaveCount(0) }
  await name('Vecchio')
  await page.evaluate(() => { IDBObjectStore.prototype.add = () => { throw new DOMException('pieno', 'QuotaExceededError') } })
  server.down = false
  await name('Recente')
  await expect.poll(() => sent(server, 'trip_put').map((c) => c.p_patch.name)).toEqual(['Vecchio', 'Recente'])
  expect(row(server, 'places2')!.data.name).toBe('Recente')
})
test('cambiando viaggio, Annulla del viaggio di prima non c\'è più', async ({ page, server }) => {
  server.trips.lisbona = lisbon()
  await page.goto(`/${ISL}/luoghi/places2`)
  await change(page); await page.getByRole('button', { name: 'Elimina' }).click(); await page.getByRole('button', { name: 'Tocca di nuovo per eliminare' }).click()
  await expect(page.getByRole('button', { name: 'Annulla' })).toBeVisible()
  await page.getByRole('button', { name: /Viaggio di prova/ }).first().click()
  await page.getByRole('dialog').getByRole('link', { name: /Lisbona/ }).click()
  await expect(page).toHaveURL(/lisbona/)
  await expect(page.getByRole('button', { name: 'Annulla' })).toHaveCount(0)
})
test('una modifica altrui non cancella il testo che sto scrivendo', async ({ page, server }) => {
  await page.goto(`/${ISL}/luoghi/places2`); await change(page)
  await page.getByLabel('Descrizione').fill('Sto scriv')
  row(server, 'places2')!.data.desc = 'Testo di Bruno'; row(server, 'places2')!.data.area = 'Sud'
  await wake(page)
  await expect(page.getByLabel('Zona')).toHaveValue('Sud')
  await expect(page.getByLabel('Descrizione')).toHaveValue('Sto scriv')
})
test('numeri: la virgola va bene, quello che non è un numero non si salva', async ({ page, server }) => {
  await page.goto(`/${ISL}/luoghi/places2`); await change(page)
  const lat = page.getByLabel('Latitudine')
  await lat.fill('63,5'); await lat.blur()
  await expect.poll(() => row(server, 'places2')!.data.lat).toBe(63.5)
  for (const bad of ['63,-', '6361', 'boh']) { await lat.fill(bad); await lat.blur(); await expect(page.getByText(/Scrivi un numero/)).toBeVisible() }
  await page.getByRole('button', { name: 'Fine' }).click()
  await page.waitForTimeout(300)
  expect(row(server, 'places2')!.data.lat).toBe(63.5)
})
test('dopo un aggiornamento la copia salvata si apre anche se la rete è quasi ferma', () => {
  const sw = readFileSync('dist/sw.js', 'utf8'), calls: string[] = []
  let on: any
  const caches = { open: async () => ({ match: async (u: string) => (u === '/' ? 'salvata' : undefined) }) }
  new Function('self', 'caches', 'location', 'fetch', sw)({ addEventListener: (n: string, f: any) => { if (n === 'fetch') on = f } }, caches, { origin: 'http://x' }, (r: any) => { calls.push(r.url); return Promise.resolve('nuova') })
  let got: any
  on({ request: { method: 'GET', mode: 'navigate', url: 'http://x/a' }, respondWith: (p: any) => { got = p } })
  return expect(got).resolves.toBe('salvata')
})
test('spostare: a pari posto funziona, e in Luoghi si resta tra quelli dello stesso giorno', async ({ page, server }) => {
  row(server, 'places3')!.o = 2
  await page.goto(`/${ISL}/luoghi/places3`); await change(page)
  await page.getByRole('button', { name: 'Sposta prima' }).click()
  await expect.poll(() => row(server, 'places3')!.o < row(server, 'places2')!.o).toBe(true)
  await expect(page.getByRole('button', { name: 'Sposta prima' })).toBeDisabled() // prima c'è solo il giorno 1
})
test('uscire toglie anche le foto del gruppo', async ({ page, server }) => {
  server.trips[ISL]!.photos.push({ id: 'f1', path: 'cartella/1.jpg', col: 'places', item: 'places3', label: '', by: 'Anna', cap: '', day: null })
  await page.goto(`/${ISL}/oggi`)
  const kept = () => page.evaluate(async () => (await (await caches.open('foto-v1')).keys()).some((r) => r.url.includes('cartella')))
  await expect.poll(kept).toBe(true)
  await page.getByRole('button', { name: /Viaggio di prova/ }).first().click(); await page.getByRole('button', { name: 'Esci' }).click()
  await expect(page.getByLabel('Codice del gruppo')).toBeVisible()
  await expect.poll(kept).toBe(false)
})
test('menu: toccare il viaggio già aperto lo chiude; un indirizzo sbagliato non è mancanza di rete', async ({ page, server }) => {
  await page.goto(`/${ISL}/oggi`)
  await page.getByRole('button', { name: /Viaggio di prova/ }).first().click()
  await page.getByRole('dialog').getByRole('link', { name: /Viaggio di prova/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  server.fail = 'Sbagliato'
  await page.goto('/Sbagliato'); await h1(page, 'Non trovo questo viaggio')
})
test.describe('durante', () => {
  test.use({ at: '2031-08-02T08:00:00Z' })
  test('un doppio tocco su Fatto segna una tappa sola', async ({ page, server }) => {
    await page.goto(`/${ISL}/oggi`)
    await page.getByRole('button', { name: 'Fatto' }).dblclick()
    await h1(page, 'Cascata larga'); await page.waitForTimeout(300)
    expect(row(server, 'places3')!.data.seen).toBeUndefined()
  })
  test('meteo e chilometri tornano con la rete', async ({ page, server }) => {
    await page.goto(`/${ISL}/luoghi`); await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    server.down = true
    await page.getByRole('link', { name: 'Oggi', exact: true }).click(); await wake(page)
    await expect(page.getByText(/Senza rete/)).toBeVisible()
    server.down = false; await wake(page)
    await expect(page.getByText('Pioggia debole')).toBeVisible(); await expect(page.getByText('45 min · 29 km')).toBeVisible()
  })
})
