import { expect, ISL, test, type Server } from './site'

const col = (s: Server, c: string) => s.trips[ISL]!.items.filter((i) => i.col === c)
const pic = (id: string, p: object) => ({ id, path: `cartella/${id}.jpg`, col: '', item: '', label: '', by: 'Bruno', cap: id, day: '2031-08-09', ...p })

test.describe('durante il viaggio', () => {
  test.use({ at: '2031-08-02T20:00:00Z' })
  test('il diario si apre su oggi, con le spese del giorno; una spesa nuova ha già la data del giorno aperto', async ({ page, server }) => {
    await page.goto('/diario')
    await expect(page).toHaveURL(`/${ISL}/diario`)
    const main = page.getByRole('main')
    await expect(main.getByRole('heading', { level: 2, name: /Le cascate/ })).toBeVisible()
    await expect(main.getByRole('region', { name: 'Spese del giorno' })).toContainText('Cena'); await expect(main.getByRole('region', { name: 'Spese del giorno' })).toContainText('20 €')
    await main.getByRole('link', { name: 'Giorno 1' }).click()
    await expect(main.getByText('Arrivati tardi ma felici')).toBeVisible()
    await main.getByRole('button', { name: 'Aggiungi spesa' }).click()
    await expect(page.getByLabel('Data')).toHaveValue('2031-08-01')
    await page.getByLabel('Descrizione').fill('Taxi'); await page.getByRole('button', { name: 'Fine' }).click()
    await expect(main.getByRole('region', { name: 'Spese del giorno' })).toContainText('Taxi')
    expect(col(server, 'costs')).toHaveLength(3)
  })
  test('una nota porta la firma e si può correggere; se non si salva, il testo resta', async ({ page, server }) => {
    await page.goto(`/${ISL}/diario`)
    const box = page.getByLabel('Nuova nota')
    await box.fill('Pioggia tutto il giorno'); await page.getByRole('button', { name: 'Salva la nota' }).click()
    await expect(box).toHaveValue('')
    await expect.poll(() => col(server, 'diary').at(-1)!.data).toEqual({ day: 'days2', text: 'Pioggia tutto il giorno', by: 'Anna' })
    await page.getByRole('button', { name: /Modifica la nota di Anna/ }).click()
    await page.getByRole('dialog').getByLabel('Nota').fill('Pioggia, poi sole'); await page.getByRole('button', { name: 'Fine' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0); await expect(page.getByText('Pioggia, poi sole')).toBeVisible()
    server.down = true
    await page.evaluate(() => { IDBObjectStore.prototype.add = () => { throw new DOMException('no', 'QuotaExceededError') } })
    await box.fill('Da non perdere'); await page.getByRole('button', { name: 'Salva la nota' }).click()
    await expect(page.getByText(/non salvata/)).toBeVisible(); await expect(box).toHaveValue('Da non perdere')
  })
})
test('foto del giorno: quelle del giorno e quelle di quella data, una volta sola e senza scontrini', async ({ page, server }) => {
  server.trips[ISL]!.photos.push(pic('tutte-e-due', { col: 'days', item: 'days1', day: '2031-08-01' }), pic('data', { day: '2031-08-01' }), pic('giorno', { col: 'days', item: 'days1' }), pic('scontrino', { col: 'costs', item: 'costs1', day: '2031-08-01' }), pic('altro', {}))
  await page.goto(`/${ISL}/diario?g=1`)
  await expect(page.getByRole('main').getByRole('button', { name: /^Apri la foto/ })).toHaveCount(3)
  await page.getByRole('main').locator('input[type=file]').setInputFiles('public/img/p02.jpg')
  await expect.poll(() => server.trips[ISL]!.photos[0]).toMatchObject({ col: 'days', item: 'days1' })
})
test('le note di un giorno eliminato restano leggibili', async ({ page, server }) => {
  col(server, 'diary')[0]!.data.day = 'sparito'
  await page.goto(`/${ISL}/diario?g=1`)
  await expect(page.getByRole('region', { name: 'Note senza giorno' })).toContainText('Arrivati tardi')
})
test('idea nuova firmata, e si vota dalla riga', async ({ page, server }) => {
  await page.goto('/idee'); await expect(page).toHaveURL(`/${ISL}/idee`)
  await page.getByRole('button', { name: 'Aggiungi idea' }).click()
  await page.getByLabel('Idea', { exact: true }).fill('Cena al porto'); await page.getByRole('button', { name: 'Fine' }).click()
  await expect.poll(() => col(server, 'ideas').at(-1)!.data).toEqual({ text: 'Cena al porto', by: 'Anna' })
  await page.getByRole('button', { name: 'Mi piace: Bagno caldo' }).click()
  await expect.poll(() => server.trips[ISL]!.votes).toEqual([{ col: 'ideas', item: 'ideas1', member: 'Anna' }])
})
test.describe('dopo il viaggio', () => {
  test.use({ at: '2031-08-10T08:00:00Z' })
  test('Oggi mostra diario, foto e conti da chiudere', async ({ page, server }) => {
    server.trips[ISL]!.photos.push(pic('porto', {}), pic('scontrino', { col: 'costs' }))
    await page.goto(`/${ISL}/oggi`)
    const main = page.getByRole('main')
    await expect(main.getByRole('heading', { level: 1, name: 'Bentornati' })).toBeVisible()
    await expect(main).toContainText('Amico 3 dà 100 € ad Anna')
    await expect(main.getByRole('button', { name: /^Apri la foto/ })).toHaveCount(1)
    await main.getByRole('link', { name: /Diario/ }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Diario' })).toBeVisible()
  })
})
