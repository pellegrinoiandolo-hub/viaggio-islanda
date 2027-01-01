/* What people do on the site. */
import { expect, test } from './site.js'

const item = (server, id) => server.state.items.find((x) => x.id === id)?.data

test.describe('ingresso', () => {
  test.use({ inside: false })
  test('il nome prende il posto di un segnaposto', async ({ page, server }) => {
    await page.goto('/')
    await page.getByPlaceholder('parola-1234').fill('abc-1'); await page.getByPlaceholder(/^Come ti/).fill('Carla')
    await page.getByRole('button', { name: 'Entra' }).click()
    await expect(page.locator('.side-me')).toHaveText('Sei Carla')
    await expect(page.locator('.toast')).toHaveText(/^Ciao Carla, mancano \d+ giorni$/)
    await expect.poll(() => item(server, 'info').members).toBe('Anna\nBruno\nCarla\nAmico 4')
  })
})

test('spese: divisione, saldi ed Excel', async ({ page }) => {
  await page.goto('/spese')
  for (const [desc, amount, split] of [['Cena', '100', ['Anna', 'Bruno']], ['Benzina', '60', []]]) {
    await page.getByRole('button', { name: 'Aggiungi spesa' }).click()
    const sheet = page.locator('.sheet')
    await sheet.getByLabel('Descrizione').fill(desc); await sheet.getByLabel('Importo').fill(amount)
    for (const m of split) await sheet.locator('.fld-set').getByRole('button', { name: m, exact: true }).click()
    await sheet.getByRole('button', { name: 'Fatto' }).click()
  }
  const due = (name) => page.locator('.balances .bal', { hasText: name }).locator('> b')
  await expect(due('Anna')).toHaveText(/^\+95\s€$/) // paid 160, owes 50 + 15
  await expect(due('Bruno')).toHaveText(/^-65\s€$/)
  await expect(due('Amico 3')).toHaveText(/^-15\s€$/)
  await expect(page.locator('.row', { hasText: 'Cena' })).toContainText('Divisa tra Anna, Bruno')
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Esporta in Excel' }).click()])
  expect(file.suggestedFilename()).toBe('Spese Viaggio di prova.xlsx')
})

test('una voce nuova lasciata vuota sparisce, una scritta resta', async ({ page, server }) => {
  const n = () => server.state.items.filter((x) => x.col === 'pack').length
  await page.goto('/bagaglio')
  const sheet = page.getByRole('dialog', { name: 'Aggiungi oggetto' }), add = page.getByRole('button', { name: 'Aggiungi oggetto' })
  await add.click(); await expect(sheet).toBeVisible(); await expect.poll(n).toBe(3)
  await sheet.getByRole('button', { name: 'Fatto' }).click(); await expect(page.locator('.row')).toHaveCount(2); await expect.poll(n).toBe(2)
  await add.click(); await sheet.getByLabel('Cosa').fill('Borraccia'); await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0); await expect(page.getByRole('checkbox', { name: 'Preso: Borraccia' })).toBeVisible(); await expect.poll(n).toBe(3)
})

test('eliminare si può annullare, voti compresi', async ({ page, server }) => {
  server.state.votes = [{ col: 'ideas', item: 'ideas1', member: 'Bruno' }]
  await page.goto('/idee'); await page.getByRole('button', { name: 'Modifica' }).click()
  await page.getByRole('button', { name: 'Elimina' }).click(); await page.getByRole('button', { name: /Tocca di nuovo/ }).click()
  await expect(page.locator('.card')).toHaveCount(0); await expect.poll(() => item(server, 'ideas1')).toBe(undefined); expect(server.state.votes).toEqual([])
  await page.getByRole('button', { name: 'Annulla' }).click()
  await expect(page.locator('.card')).toContainText('Voti: Bruno'); await expect.poll(() => server.state.votes.length).toBe(1)
  expect(item(server, 'ideas1')).toEqual({ text: 'Una idea', by: 'Anna' })
})

test('in viaggio: oggi, il 112 da toccare e i luoghi del giorno', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2031-08-02T12:00:00Z')); await page.goto('/')
  await expect(page.locator('h1')).toHaveText('Secondo giorno'); await expect(page.locator('.figures')).toHaveCount(0)
  await expect(page.locator('a.sos')).toHaveAttribute('href', 'tel:112'); await expect(page.locator('.sos')).toHaveCount(1)
  await page.goto('/luoghi'); await expect(page.locator('.card .title')).toHaveText(['Cascata', /Canyon segreto/])
  await page.getByLabel('Giorno').selectOption('Fuori programma'); await expect(page.locator('.card .title')).toHaveText(['Lontano'])
  await page.goto('/luoghi#places1'); await expect(page.locator('.card')).toHaveCount(5); await expect(page.locator('#places1')).toBeInViewport()
})

test('una lettura lenta non annulla una spunta appena fatta', async ({ page, server }) => {
  await page.goto('/bagaglio', { waitUntil: 'networkidle' })
  const reads = () => server.calls.filter((c) => c === 'get_state').length, before = reads()
  server.slow = 900
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect.poll(reads).toBeGreaterThan(before)
  const tick = page.locator('.row .tick').first(); await tick.click()
  for (let i = 0; i < 20; i++) { await page.waitForTimeout(80); expect(await tick.isChecked()).toBe(true) }
})

test('ultima spunta: la valigia è pronta', async ({ page }) => {
  await page.goto('/bagaglio')
  const ticks = page.locator('.row .tick'), toast = page.locator('.toast')
  await ticks.nth(0).check(); await expect(toast).toHaveText('Salvato')
  await ticks.nth(1).check(); await expect(toast).toHaveText('Valigia pronta, non manca niente')
  await ticks.nth(1).uncheck(); await expect(toast).toHaveText('Salvato')
})

test('cielo del giorno: il segno di adesso solo nel giorno di oggi', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2031-08-02T12:00:00Z')); await page.goto('/itinerario')
  await expect(page.locator('.sky')).toHaveCount(3); await expect(page.locator('.sky i')).toHaveCount(1)
  await expect(page.locator('.sky i')).toHaveAttribute('style', 'left: 50%;')
})

test('tastiera: finestra, focus ed Esc', async ({ page, server }) => {
  await page.goto('/idee')
  const edit = page.locator('.tools .btn-quiet').first()
  await edit.focus(); await page.keyboard.press('Enter')
  for (let i = 0; i < 15; i++) { await page.keyboard.press('Tab'); expect(await page.evaluate(() => document.querySelector('.sheet').contains(document.activeElement))).toBe(true) }
  await page.locator('.sheet textarea').first().fill('Scritto e poi Esc'); await page.keyboard.press('Escape')
  await expect(page.locator('.sheet')).toHaveCount(0); await expect(edit).toBeFocused()
  await expect.poll(() => item(server, 'ideas1').text).toBe('Scritto e poi Esc')
  await page.locator('.side nav').getByRole('link', { name: 'Guida pratica' }).click()
  await expect(page).toHaveTitle(/^Guida pratica/); await expect(page.locator('main')).toBeFocused()
})

test('la foto grande si apre da tastiera e con un clic sul titolo', async ({ page, server }) => {
  server.state.photos = [{ id: 'f1', path: 'x/a.jpg', col: 'days', item: 'days1', cap: 'Uno' }]
  await page.goto('/')
  await page.getByRole('button', { name: 'Apri le foto' }).press('Enter'); await expect(page.locator('.lightbox')).toHaveCount(1)
  await page.keyboard.press('Escape'); await expect(page.locator('.lightbox')).toHaveCount(0)
  await page.getByRole('heading', { level: 1 }).click(); await expect(page.locator('.lightbox')).toHaveCount(1)
})

test('diario: nota salvata, e tenuta se il salvataggio non riesce', async ({ page, server }) => {
  await page.goto('/diario')
  const day = page.locator('.diary').first(), text = day.locator('textarea'), save = day.getByRole('button', { name: /Salva la nota/ })
  await text.fill('Prima nota'); await save.click()
  await expect(day.locator('.diary-note')).toContainText('Prima nota'); await expect(text).toHaveValue('')
  server.fail = 'put_item'
  await text.fill('Seconda nota'); await save.click()
  await expect(page.locator('.toast.on')).toBeVisible(); await expect(text).toHaveValue('Seconda nota')
})

test('senza rete: pagine, foto e modifiche in attesa', async ({ page, context, server }) => {
  server.state.photos = [{ id: 'f1', path: 'x/a.jpg', col: 'days', item: 'days1', cap: 'Uno' }, { id: 'f2', path: 'x/b.jpg', col: '', item: '', cap: 'Due' }]
  await page.goto('/foto', { waitUntil: 'networkidle' })
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await page.reload({ waitUntil: 'networkidle' }) // now served by the service worker
  await expect.poll(() => page.evaluate(async () => (await (await caches.open('run-v1')).keys()).filter((r) => /storage/.test(r.url)).length)).toBe(2)
  server.down = true; await context.setOffline(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect.poll(() => page.locator('.tile img').evaluateAll((a) => a.filter((i) => i.naturalWidth > 0).length)).toBe(2)
  await page.goto('/guida', { waitUntil: 'domcontentloaded' }); await expect(page.locator('.card')).toHaveCount(1)
  await page.goto('/bagaglio', { waitUntil: 'domcontentloaded' }); await page.locator('.row .tick').first().check()
  await expect(page.locator('.offline')).toContainText('1 modifica in attesa')
  expect(item(server, 'pack1').done).toBeFalsy()
  server.down = false; await context.setOffline(false)
  await expect.poll(() => item(server, 'pack1').done).toBe(true); await expect(page.locator('.offline')).toHaveCount(0)
})

test('meteo: la mattina senza rete restano le previsioni scaricate la sera prima', async ({ page, context }) => {
  await page.clock.setFixedTime(new Date('2031-08-01T20:00:00Z')); await page.goto('/', { waitUntil: 'networkidle' })
  await expect(page.locator('.meteo-row')).toContainText('Città')
  await context.route(/api\.open-meteo\.com/, (r) => r.abort())
  await page.clock.setFixedTime(new Date('2031-08-02T07:00:00Z')); await page.goto('/')
  await expect(page.locator('.meteo-row')).toContainText('Cascata'); await expect(page.locator('.meteo')).toContainText(/Senza rete: dati di venerdì/)
  await page.getByLabel('Giorno del meteo').selectOption('2'); await expect(page.locator('.meteo')).toContainText('Meteo non disponibile senza rete')
})

test('pronti a partire: scarica, conta la mappa già vista e avvisa quando i dati invecchiano', async ({ page, context, server }) => {
  server.state.photos = [{ id: 'f1', path: 'x/a.jpg', col: 'days', item: 'days1' }]
  const row = (n) => page.locator('.road').filter({ has: page.locator('b', { hasText: n }) }), head = page.locator('.panel-title')
  await page.clock.setFixedTime(new Date('2031-05-01T20:00:00Z')); await page.goto('/pronti'); await expect(row('Meteo')).toContainText('Non ancora')
  await page.clock.setFixedTime(new Date('2031-07-31T20:00:00Z')); await page.goto('/pronti')
  await expect(row('App e foto')).toContainText('Pronto'); await expect(row('Meteo')).toContainText('0 giorni su 3')
  await page.evaluate(async () => { await navigator.serviceWorker.ready; if (!navigator.serviceWorker.controller) await new Promise((z) => navigator.serviceWorker.addEventListener('controllerchange', z, { once: true })) })
  await page.getByRole('button', { name: 'Scarica quello che manca' }).click()
  await expect(head).toHaveText('Manca una cosa'); await expect(row('Meteo')).toContainText('3 giorni su 3'); await expect(row('Nuvole')).toContainText('3 notti su 3'); await expect(row('Foto del gruppo')).toContainText('1 su 1')
  await expect(row('Mappa')).toContainText('giorni 1, 2, 3'); await expect(row('Mappa').getByRole('link')).toHaveAttribute('href', '/mappa?g=1')
  await page.evaluate(async () => { const c = await caches.open('tiles-v1') // the tiles of the three stops, as the map would leave them
    for (const u of ['9/224/136', '9/228/138']) await c.put(`https://tile.openstreetmap.org/${u}.png`, new Response('x')) })
  await page.reload(); await expect(head).toHaveText('Tutto pronto anche senza rete'); await expect(page.getByRole('button', { name: /Scarica/ })).toHaveCount(0)
  server.down = true; await context.setOffline(true); await page.clock.setFixedTime(new Date('2031-08-02T07:00:00Z')); await page.goto('/pronti', { waitUntil: 'domcontentloaded' })
  await expect(head).toHaveText('Mancano 4 cose'); await expect(row('Strade')).toContainText('Manca'); await expect(page.getByRole('button', { name: /Scarica/ })).toBeDisabled()
})

test('strade: chiuse, stati sconosciuti, ricerca e dati vecchi senza rete', async ({ page, context }) => {
  await page.clock.setFixedTime(new Date('2031-08-01T20:00:00Z')); await page.goto('/strade')
  const row = (n) => page.locator('.road', { hasText: n })
  await expect(row('Ultimo tratto per Landmannalaugar')).toContainText('Impraticabile'); await expect(row('Dyrhólaey').first()).toContainText('Chiusa')
  await expect(row('Sigalda')).toContainText('Mountain vehicles only'); await expect(row('Sigalda').locator('.care')).toHaveCount(1) // a new code is never shown as free
  await expect(row('Reynisfjara')).toContainText('Nessuna informazione')
  await expect(row('Hrauneyjar')).toBeHidden(); await page.getByText('1 tratto libero').click(); await expect(row('Hrauneyjar')).toContainText('Libera')
  await page.getByRole('searchbox').fill('blafell'); await expect(page.locator('.road')).toHaveText([/Kjalvegur.*Ghiaccio, neve spostata dal vento/])
  await context.route(/dati\/strade/, (r) => r.abort())
  await page.clock.setFixedTime(new Date('2031-08-02T07:00:00Z')); await page.goto('/strade')
  await expect(page.locator('#main .meteo-warn')).toContainText(/Dati non aggiornati, di venerdì 1 agosto/); await expect(row('Ultimo tratto per Landmannalaugar')).toContainText('Impraticabile')
})

test('mappa: tappe, chicche, sentieri, servizi, giorno e variante', async ({ page }) => {
  await page.goto('/mappa')
  const stops = page.locator('.pin:not(.gem):not(.off):not(.trail)')
  await expect(stops).toHaveCount(3); await expect(page.locator('.pin.gem')).toHaveCount(1); await expect(page.locator('.pin.off')).toHaveCount(1); await expect(page.locator('.pin.trail')).toHaveCount(0)
  await page.getByRole('button', { name: 'Partenze dei sentieri' }).click(); await expect(page.locator('.pin.trail')).toHaveCount(1)
  await page.getByRole('button', { name: 'Supermercati' }).click(); await expect(page.locator('.leaflet-overlay-pane canvas').first()).toBeAttached()
  await page.getByLabel('Giorno', { exact: true }).selectOption('2')
  await expect(page.locator('.day-n')).toHaveText('2'); await expect(page.locator('.plain li')).toHaveText([/Cascata/, /Canyon segreto.*Chicca/])
  await page.getByLabel('Itinerario da mostrare').selectOption('variants1')
  await expect(page).toHaveURL(/v=variants1/); await expect(page.locator('.pin.var')).toHaveCount(2)
})

test('mappa: la strada si traccia solo quando cambia il percorso', async ({ page }) => {
  await page.goto('/mappa')
  const legs = page.locator('path.leg'); await expect(legs).toHaveCount(2)
  await page.getByRole('button', { name: 'Partenze dei sentieri' }).click(); await expect(page.locator('.pin.trail')).toHaveCount(1); await expect(legs).toHaveCount(0)
  await page.getByLabel('Giorno', { exact: true }).selectOption('2'); await expect(legs).toHaveCount(1)
})

test('luoghi: solo chicche', async ({ page }) => {
  await page.goto('/luoghi'); await expect(page.locator('.card')).toHaveCount(5)
  await page.getByLabel('Solo chicche').check(); await expect(page.locator('.card')).toHaveCount(1)
})

test.describe('aurora', () => {
  for (const oldKp of [true, false]) test('previsione con il formato NOAA ' + (oldKp ? 'vecchio' : 'nuovo'), async ({ page, server }) => {
    server.now = '2031-09-20T20:00:00Z'; server.oldKp = oldKp
    await page.clock.setFixedTime(new Date(server.now)); await page.goto('/aurora')
    await expect(page.locator('.aur-night').first()).toContainText('Buone probabilità'); await expect(page.locator('.aur-night').first()).toContainText('4,0')
  })
  test("all'una di notte la notte in corso è ancora stanotte", async ({ page, server }) => {
    server.now = '2031-09-20T01:00:00Z'
    await page.clock.setFixedTime(new Date(server.now)); await page.goto('/aurora')
    await expect(page.locator('.aur-night .kicker')).toHaveText(['Stanotte', /20/, /21/])
  })
  test('nuvole di tutte le tappe, leggibili anche senza rete', async ({ page, context, server }) => {
    server.state.items.filter((x) => x.col === 'days').forEach((x, i) => { x.data.date = '2031-09-2' + i })
    server.now = '2031-09-20T20:00:00Z'; await page.clock.setFixedTime(new Date(server.now)); await page.goto('/aurora')
    const col = page.locator('.aur-t td[data-l="Nuvole"]'), cards = page.locator('.aur-night')
    await expect(col).toHaveText(['20%', '50%', /%/]); await expect(cards.nth(1)).toContainText('50%'); await expect(cards.nth(1)).toContainText('Possibile')
    await context.route(/open-meteo/, (r) => r.abort()); await page.clock.setFixedTime(new Date('2031-09-21T20:00:00Z')); await page.reload()
    await expect(col).toHaveText(['—', '50%', /%/]); await expect(cards.first()).toContainText('50%'); await expect(page.getByText(/Nuvole scaricate sabato 20 settembre/)).toBeVisible()
  })
  test('la colonna Notte compare solo se le notti sono diverse', async ({ page, server }) => {
    server.state.items.filter((x) => x.col === 'days').forEach((x, i) => { x.data.date = '2031-08-1' + i })
    await page.goto('/aurora'); await expect(page.getByText(/^Tutte le notti:/)).toBeVisible(); await expect(page.locator('.aur-w')).toHaveCount(0)
    item(server, 'days3').date = '2031-12-20'
    await page.reload(); await expect(page.locator('.aur-w')).toHaveCount(3); await expect(page.getByText(/^Tutte le notti:/)).toHaveCount(0)
  })
})

test('un dato rotto non blocca il resto del sito', async ({ page, server }) => {
  item(server, 'guide1').title = { a: 1 }
  await page.goto('/guida'); await expect(page.getByText('Qualcosa non va')).toBeVisible(); await expect(page.locator('.side')).toBeVisible()
})
