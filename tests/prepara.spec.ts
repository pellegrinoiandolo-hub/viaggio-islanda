import { expect, ISL, sent, test, type Server } from './site'

const row = (s: Server, id: string) => s.trips[ISL]!.items.find((i) => i.id === id)

test('prenotazioni: si spunta sul posto, si annulla, e il riepilogo segue', async ({ page, server }) => {
  await page.goto(`/${ISL}/prepara`)
  await expect(page).toHaveURL(`/${ISL}/prenotazioni`)
  const main = page.getByRole('main'), names = main.getByRole('listitem').locator('b')
  await expect(main).toContainText('1 di 5')
  await expect(main).toContainText('30 €') // 90 € in tre
  const before = await names.allTextContents()
  await main.getByRole('checkbox', { name: 'Fatto: Comprare la mappa' }).click()
  await expect(main).toContainText('2 di 5')
  expect(await names.allTextContents()).toEqual(before)
  await expect.poll(() => row(server, 'tasks1')!.data.done).toBe(true)
  await page.getByRole('button', { name: 'Annulla' }).click()
  await expect(main).toContainText('1 di 5')
  await expect.poll(() => row(server, 'tasks1')!.data.done).toBe(false)
})
test('una spunta arrivata da un altro telefono non cancella la mia, e una riga nuova non ne sposta altre', async ({ page, server }) => {
  await page.goto(`/${ISL}/prenotazioni`)
  const box = (n: string) => page.getByRole('checkbox', { name: 'Fatto: ' + n })
  await expect(box('Comprare la mappa')).toBeVisible()
  server.down = true
  await box('Comprare la mappa').click()
  row(server, 'tasks5')!.data.done = true
  server.trips[ISL]!.items.push({ col: 'tasks', id: 'altra', o: 9, data: { text: 'Aggiunta da Bruno' } })
  server.down = false
  await page.evaluate(() => dispatchEvent(new Event('online')))
  await expect(page.getByText('Aggiunta da Bruno')).toBeVisible()
  await expect(box('Comprare la mappa')).toBeChecked(); await expect(box('Assicurazione')).toBeChecked()
  await expect(page.getByRole('main').getByRole('listitem').last()).toContainText('Aggiunta da Bruno')
  expect(row(server, 'tasks1')!.data.done).toBe(true)
})
test('filtro per persona: le sue cose e quelle di tutti; Indietro lo ritrova', async ({ page }) => {
  await page.goto(`/${ISL}/bagaglio`)
  const items = page.getByRole('main').getByRole('listitem')
  await page.getByLabel('Di chi').selectOption('Anna')
  await expect(items.locator('b')).toHaveText(['Scarponi', 'Passaporto'])
  await page.getByRole('link', { name: /Passaporto/ }).click()
  await page.goBack()
  await expect(items).toHaveCount(2)
  await page.getByLabel('Di chi').selectOption('Amico 3')
  await expect(items.locator('b')).toHaveText(['Scarponi'])
})
test('bagaglio e acquisti divisi per categoria, le categorie sconosciute in Altro', async ({ page }) => {
  await page.goto(`/${ISL}/bagaglio`)
  const h = page.getByRole('main').getByRole('heading', { level: 2 })
  await expect(h).toHaveText(['Abbigliamento', 'Documenti', 'Altro'])
  await expect(page.getByRole('region', { name: 'Altro' })).toContainText('Cavalletto')
  await page.goto(`/${ISL}/acquisti`)
  await expect(h).toHaveText(['Prima di partire', 'Ricordi'])
})
test('alloggio nuovo nasce come idea; se non si scrive altro, sparisce', async ({ page, server }) => {
  await page.goto(`/${ISL}/alloggi`)
  await page.getByRole('button', { name: 'Aggiungi alloggio' }).click()
  await expect(page.getByLabel('Stato')).toHaveValue('Idea')
  await page.getByRole('button', { name: 'Fine' }).click()
  await expect.poll(() => server.trips[ISL]!.items.filter((i) => i.col === 'stays').length).toBe(2)
  await page.getByRole('button', { name: 'Aggiungi alloggio' }).click()
  await page.getByLabel('Nome', { exact: true }).fill('Rifugio'); await page.getByLabel('Prezzo totale').fill('99,50')
  await page.getByRole('button', { name: 'Fine' }).click()
  await expect.poll(() => server.trips[ISL]!.items.at(-1)!.data).toMatchObject({ name: 'Rifugio', status: 'Idea', price: 99.5 })
  await expect(page.getByRole('link', { name: /Rifugio/ })).toBeVisible()
})
test('voti negli acquisti: si vota dalla riga e si ordina per voti', async ({ page, server }) => {
  server.trips[ISL]!.votes = [{ col: 'shop', item: 'shop1', member: 'Bruno' }]
  await page.goto(`/${ISL}/acquisti`)
  const main = page.getByRole('main')
  const star = main.getByRole('button', { name: 'Mi piace: Maglione' })
  await expect(star).toHaveText('1')
  await star.click()
  await expect(star).toHaveText('2'); await expect(star).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => sent(server, 'trip_vote').length).toBe(1)
  await main.getByRole('button', { name: 'Più votati' }).click()
  await expect(main.getByRole('listitem').locator('b')).toHaveText(['Maglione', 'Adattatore'])
})
test('scheda e modulo di una voce da spuntare: niente foto grande, persona fra i partecipanti', async ({ page, server }) => {
  await page.goto(`/${ISL}/prenotazioni/tasks3`)
  await expect(page.getByRole('heading', { level: 1, name: 'Prenotare il bus' })).toBeVisible()
  await expect(page.locator('.hero')).toHaveCount(0)
  await page.getByRole('button', { name: 'Fatto', exact: true }).click()
  await expect.poll(() => row(server, 'tasks3')!.data.done).toBe(true)
  await page.getByRole('button', { name: 'Modifica', exact: true }).click()
  await expect(page.getByLabel('Chi se ne occupa').getByRole('option')).toHaveText(['—', 'Anna', 'Bruno', 'Amico 3'])
})
test('i vecchi indirizzi delle liste aprono la lista giusta', async ({ page }) => {
  for (const [from, to] of [['prenotazioni', 'prenotazioni'], ['alloggi#stays1', 'alloggi/stays1'], ['bagaglio', 'bagaglio'], ['acquisti', 'acquisti']]) {
    await page.goto('/' + from); await expect(page).toHaveURL(`/${ISL}/${to}`)
  }
})
