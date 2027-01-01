import type { Page } from '@playwright/test'
import { expect, ISL, sent, test, type Server } from './site'

const pic = (id: string, p = {}) => ({ id, path: `cartella/${id}.jpg`, col: '', item: '', label: '', by: 'Bruno', cap: '', day: '2031-08-01', ...p })
const line = (page: Page, name: string) => page.getByRole('main').getByRole('listitem').filter({ has: page.getByText(name, { exact: true }) })
const box = (s: Server) => s.trips[ISL]!
const drop = async (page: Page, id: string) => { await page.goto(`/${ISL}/spese/${id}`); await page.getByRole('button', { name: 'Modifica' }).click(); await page.getByRole('button', { name: 'Elimina' }).click(); await page.getByRole('button', { name: /Tocca di nuovo/ }).click(); await expect(page.getByRole('button', { name: 'Annulla' })).toBeVisible() }

test('una foto il cui file non c\'è più è nominata e non conta come mancante; se torna, si riprende', async ({ page, context, server }) => {
  box(server).photos.push(pic('buona'), pic('persa', { cap: 'Il faro' })); let status = 400
  await context.route(/cartella\/persa\.jpg/, (r) => (status === 200 ? r.fallback() : r.fulfill({ status, headers: { 'access-control-allow-origin': '*' }, body: '{}' })))
  await page.goto(`/${ISL}/pronti`); await page.evaluate(() => navigator.serviceWorker.ready)
  await expect(line(page, 'Foto')).toContainText('Il faro'); await expect(line(page, 'Foto')).toContainText('Pronto'); await expect(line(page, 'Foto')).toContainText('3 su 3')
  status = 200; await page.reload(); await expect(line(page, 'Foto')).toContainText('4 su 4'); await expect(line(page, 'Foto')).not.toContainText('Il faro')
})
test('la didascalia appena salvata non torna vecchia dopo una lettura', async ({ page, context, server }) => {
  box(server).photos.push(pic('a', { cap: 'Vecchia' })); await page.goto(`/${ISL}/foto`); await page.getByRole('button', { name: /^Apri la foto/ }).click()
  await context.route(/rpc\/set_photo_cap/, async (r) => { await new Promise((z) => setTimeout(z, 900)); return r.fallback() })
  await page.getByLabel('Didascalia').fill('Nuova'); await page.getByLabel('Didascalia').blur(); await page.evaluate(() => dispatchEvent(new Event('online'))) // una lettura parte mentre la didascalia è ancora in viaggio
  for (let i = 0; i < 12; i++) { await expect(page.getByLabel('Didascalia')).toHaveValue('Nuova', { timeout: 1 }); await page.waitForTimeout(100) }
  await expect.poll(() => box(server).photos[0].cap).toBe('Nuova')
})
test('risposta persa dopo il caricamento: dice di controllare prima di riprovare', async ({ page, context, server }) => {
  await page.goto(`/${ISL}/foto`); await context.route(/rpc\/trip_photo/, async (r) => { await r.fetch().catch(() => {}); return r.abort('connectionreset') })
  await page.getByRole('main').locator('input[type=file]').setInputFiles('public/img/p02.jpg')
  await expect(page.getByRole('alert')).toContainText('Controlla se compare prima di riprovare'); await expect(page.getByRole('alert')).not.toContainText('Non caricat'); expect(server.files).toHaveLength(1)
})
test('gli scontrini di una spesa eliminata se ne vanno solo quando non si può più annullare', async ({ page, server }) => {
  box(server).photos.push(pic('uno', { col: 'costs', item: 'costs1' }), pic('due', { col: 'costs', item: 'costs2' }), pic('mare')); server.files = ['cartella/uno.jpg', 'cartella/due.jpg', 'cartella/mare.jpg']
  await page.clock.install(); await drop(page, 'costs1'); await expect.poll(() => sent(server, 'trip_del').length).toBe(1); expect(sent(server, 'del_photo')).toEqual([])
  await page.getByRole('button', { name: 'Annulla' }).click(); await page.clock.runFor(10000); await expect.poll(() => box(server).items.some((i) => i.id === 'costs1')).toBe(true); expect(sent(server, 'del_photo')).toEqual([]); expect(box(server).photos).toHaveLength(3)
  await drop(page, 'costs1'); await page.clock.runFor(9000); await expect.poll(() => box(server).photos.map((p) => p.id)).toEqual(['due', 'mare']); await expect.poll(() => server.files).toEqual(['cartella/due.jpg', 'cartella/mare.jpg'])
})
test('senza rete gli scontrini partono con la coda; eliminare un luogo lascia le sue foto', async ({ page, server }) => {
  box(server).photos.push(pic('uno', { col: 'costs', item: 'costs1' }), pic('luogo', { col: 'places', item: 'places1' })); server.files = ['cartella/uno.jpg', 'cartella/luogo.jpg']
  await page.goto(`/${ISL}/spese`); await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); server.down = true; await drop(page, 'costs1')
  await page.getByRole('link', { name: 'Gruppo' }).filter({ visible: true }).first().click(); await page.waitForTimeout(8500); server.down = false; await page.evaluate(() => dispatchEvent(new Event('online')))
  await expect.poll(() => box(server).photos.map((p) => p.id)).toEqual(['luogo']); await expect.poll(() => server.files).toEqual(['cartella/luogo.jpg']); expect(sent(server, 'del_photo').at(-1)).not.toHaveProperty('p_trip')
})
test('con «Più votati» la riga non si sposta finché si resta sulla pagina', async ({ page, server }) => {
  box(server).votes.push({ col: 'variants', item: 'variants1', member: 'Bruno' }); box(server).items.push({ col: 'variants', id: 'variants2', o: 2, data: { name: 'Giro lungo' } }, { col: 'variants', id: 'variants3', o: 3, data: { name: 'Giro alto' } })
  await page.goto(`/${ISL}/varianti?ordine=voti`); const rows = page.getByRole('main').locator('.rows li b'); await expect(rows).toHaveText(['Giro corto', 'Giro lungo', 'Giro alto'])
  await page.getByRole('button', { name: 'Mi piace: Giro alto' }).click(); await expect.poll(() => box(server).votes.length).toBe(2); await expect(rows).toHaveText(['Giro corto', 'Giro lungo', 'Giro alto'])
  await page.getByRole('button', { name: 'In ordine' }).click(); await page.getByRole('button', { name: 'Più votati' }).click(); await expect(rows).toHaveText(['Giro corto', 'Giro alto', 'Giro lungo'])
})
test('Oggi prima del viaggio: notti prenotate e bagaglio pronto', async ({ page, server }) => {
  box(server).items.find((i) => i.id === 'pack1')!.data.done = true; await page.goto(`/${ISL}/oggi`)
  await expect(page.getByRole('main').getByRole('link', { name: 'Notti prenotate 2 di 2' })).toHaveAttribute('href', `/${ISL}/alloggi`); await expect(page.getByRole('main').getByRole('link', { name: 'Bagaglio pronto 1 di 4' })).toHaveAttribute('href', `/${ISL}/bagaglio`)
})
test('se la rete torna mentre un invio sta fallendo, si riprova subito', async ({ page, context, server }) => {
  await page.goto(`/${ISL}/prenotazioni`); let hang = true; await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await context.route(/rpc\/trip_put/, async (r) => { if (!hang) return r.fallback(); hang = false; await new Promise((z) => setTimeout(z, 1000)); return r.abort('internetdisconnected') })
  await page.getByRole('checkbox', { name: 'Fatto: Comprare la mappa' }).click(); await expect.poll(() => hang).toBe(false); await page.evaluate(() => dispatchEvent(new Event('online')))
  await expect.poll(() => box(server).items.find((i) => i.id === 'tasks1')!.data.done).toBe(true)
})
