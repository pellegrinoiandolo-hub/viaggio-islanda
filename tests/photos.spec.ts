import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, ISL, test, type Server } from './site'

const FILE = 'public/img/p02.jpg', photos = (s: Server) => s.trips[ISL]!.photos
const some = (n: number, p = {}) => Array.from({ length: n }, (_, i) => ({ id: 'f' + i, path: `cartella/${i}.jpg`, col: '', item: '', label: '', by: 'Bruno', cap: i ? '' : 'Il porto', day: '2031-08-01', ...p }))
const pick = (page: Page, files: any) => page.getByRole('main').locator('input[type=file]').setInputFiles(files)
const broken = { name: 'rotta.heic', mimeType: 'image/heic', buffer: Buffer.from('non è una foto') }
const thumbs = (page: Page) => page.getByRole('main').getByRole('button', { name: /^Apri la foto/ })

test('due foto caricate compaiono, quella illeggibile è nominata', async ({ page, server }) => {
  await page.goto('/foto'); await expect(page).toHaveURL(`/${ISL}/foto`)
  await pick(page, [{ name: 'a.jpg', mimeType: 'image/jpeg', buffer: readFileSync(FILE) }, broken, { name: 'b.jpg', mimeType: 'image/jpeg', buffer: readFileSync(FILE) }])
  await expect(page.getByRole('alert')).toContainText('rotta.heic')
  await expect(thumbs(page)).toHaveCount(2)
  expect(server.files).toHaveLength(2)
  for (const f of server.files) expect(f).toMatch(/^[0-9a-f]{64}\/\w+\.jpg$/)
  expect(photos(server)[0]).toMatchObject({ by: 'Anna', path: server.files[1] })
})
test('se la rete cade a metà, sale quello che può e il resto è nominato', async ({ page, server }) => {
  await page.goto(`/${ISL}/foto`); server.upload = 'once'
  const buffer = readFileSync(FILE)
  await pick(page, [{ name: 'prima.jpg', mimeType: 'image/jpeg', buffer }, { name: 'seconda.jpg', mimeType: 'image/jpeg', buffer }])
  await expect(page.getByRole('alert')).toContainText('prima.jpg'); await expect(page.getByRole('alert')).not.toContainText('seconda.jpg')
  await expect(thumbs(page)).toHaveCount(1)
})
test('se il database rifiuta la foto, il file caricato si toglie e non resta un riquadro vuoto', async ({ page, server }) => {
  await page.goto(`/${ISL}/foto`); server.fail = 'trip_photo'
  await pick(page, FILE)
  await expect(page.getByRole('alert')).toContainText('p02.jpg')
  await expect.poll(() => server.files).toEqual([])
  await expect(thumbs(page)).toHaveCount(0)
})
test('una foto aggiunta da un luogo ne diventa la copertina', async ({ page, server }) => {
  await page.goto(`/${ISL}/luoghi/places6`)
  await pick(page, FILE)
  await expect(page.locator('.hero > img')).toHaveAttribute('src', new RegExp(`${'/storage/v1/object/public/photos/'}`))
  expect(photos(server)[0]).toMatchObject({ col: 'places', item: 'places6', label: 'Lontano' })
})
test('visore: frecce, didascalia, Esc e Indietro', async ({ page, server }) => {
  photos(server).push(...some(3))
  await page.goto(`/${ISL}/luoghi`); await page.goto(`/${ISL}/foto`)
  await thumbs(page).first().click()
  const box = page.getByRole('dialog')
  await expect(box).toContainText('1 di 3'); await expect(box.getByLabel('Didascalia')).toHaveValue('Il porto')
  await page.keyboard.press('ArrowRight'); await expect(box).toContainText('2 di 3')
  await box.getByLabel('Didascalia').fill('Tramonto'); await page.keyboard.press('ArrowLeft') // dentro un campo la freccia muove il cursore
  await expect(box).toContainText('2 di 3')
  await box.getByRole('button', { name: 'Foto dopo' }).click(); await expect(box).toContainText('3 di 3')
  await expect.poll(() => photos(server)[1].cap).toBe('Tramonto')
  await expect(box.getByRole('button', { name: 'Foto dopo' })).toHaveCount(0)
  await page.keyboard.press('Escape'); await expect(box).toHaveCount(0)
  await thumbs(page).nth(1).click(); await page.goBack()
  await expect(box).toHaveCount(0); await expect(page).toHaveURL(/\/foto$/)
})
test('eliminare chiede conferma e toglie anche il file', async ({ page, server }) => {
  photos(server).push(...some(2)); server.files = ['cartella/0.jpg', 'cartella/1.jpg']
  await page.goto(`/${ISL}/foto`)
  await thumbs(page).first().click()
  const box = page.getByRole('dialog')
  await box.getByRole('button', { name: 'Elimina' }).click(); expect(photos(server)).toHaveLength(2)
  await box.getByRole('button', { name: 'Tocca di nuovo per eliminare' }).click()
  await expect(box).toContainText('1 di 1')
  await expect.poll(() => server.files).toEqual(['cartella/1.jpg'])
  await box.getByRole('button', { name: 'Elimina' }).click(); await box.getByRole('button', { name: 'Tocca di nuovo per eliminare' }).click()
  await expect(box).toHaveCount(0); await expect(thumbs(page)).toHaveCount(0)
})
test('lo scontrino resta sulla spesa: non va in galleria', async ({ page, server }) => {
  await page.goto(`/${ISL}/spese/costs2`)
  await expect(page.getByText('Aggiungi lo scontrino')).toBeVisible()
  await pick(page, FILE)
  await expect(thumbs(page)).toHaveCount(1)
  expect(photos(server)[0]).toMatchObject({ col: 'costs', item: 'costs2' })
  await page.goto(`/${ISL}/foto`)
  await expect(page.getByText('Ancora nessuna foto')).toBeVisible()
})
test('senza rete non si carica e si capisce perché', async ({ page, server }) => {
  photos(server).push(...some(1))
  await page.goto(`/${ISL}/foto`); await expect(thumbs(page)).toHaveCount(1)
  server.down = true; await page.evaluate(() => dispatchEvent(new Event('offline')))
  await expect(page.getByText('Per caricare le foto serve la rete')).toBeVisible()
  await expect(page.getByRole('main').locator('input[type=file]')).toBeDisabled()
  await thumbs(page).first().click()
  await expect(page.getByRole('dialog').getByText('Il porto')).toBeVisible(); await expect(page.getByRole('dialog').getByRole('button', { name: 'Elimina' })).toHaveCount(0)
})
test('le foto del gruppo, scontrini esclusi, restano sul telefono e se ne vanno con Esci', async ({ page, server }) => {
  photos(server).push(...some(2), ...some(1, { id: 's', path: 'cartella/scontrino.jpg', col: 'costs', item: 'costs1' }))
  await page.goto(`/${ISL}/foto`)
  const had = () => page.evaluate(async () => (await (await caches.open('foto-v1')).keys()).map((r) => r.url).filter((u) => u.includes('cartella')).map((u) => u.split('/').at(-1)).sort())
  await expect.poll(had).toEqual(['0.jpg', '1.jpg'])
  await page.getByRole('button', { name: /Viaggio di prova/ }).first().click(); await page.getByRole('button', { name: 'Esci' }).click()
  await expect(page.getByLabel('Codice del gruppo')).toBeVisible()
  await expect.poll(had).toEqual([])
})
