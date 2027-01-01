/* Sito di prova: dati inventati (il repository è pubblico, mai quelli veri) e ogni servizio esterno finto. */
import { test as base, expect, type BrowserContext, type Page } from '@playwright/test'

type Row = { col: string; id: string; o: number; data: Record<string, any> }
type Vote = { col: string; item: string; member: string }
export type Box = { items: Row[]; votes: Vote[]; photos: any[] }
export type Server = {
  trips: Record<string, Box>; calls: { fn: string; [arg: string]: any }[]
  down: boolean; fail: string; slow: number; lost: string; noRoad: boolean; weather: number; files: string[]; upload: 'ok' | 'no' | 'once'
  now: string; cloud: Record<string, number>; kp: number; oldKp: boolean; roads: Record<string, unknown>[] // `cloud`: nuvole per latitudine, di norma 20%
}
export const ISL = 'islanda-2027'

const list = (col: string, rows: Record<string, any>[]): Row[] => rows.map((data, i) => ({ col, id: col + (i + 1), o: i + 1, data }))
export const LONG = 'Lagonascosto: pane cotto nella terra calda e gelato della fattoria di Efstalandsfjallabrekka'
const iceland = (): Box => ({ votes: [], photos: [], items: [
  { col: 'trip', id: 'info', o: 0, data: { name: 'Viaggio di prova', start: '2031-08-01', end: '2031-08-03', members: 'Anna\nBruno\nAmico 3', rate: 150, budget: 1000, flyOut: 'Volo di prova, ore 9' } },
  ...list('days', [
    { title: 'Arrivo in città', date: '2031-08-01', base: 'Reykjavik', drive: '1 ora', stops: 'Ritiro auto alle 10\nPasseggiata' },
    { title: 'Le cascate', date: '2031-08-02', base: 'Vík', drive: '2 ore', stops: 'Partenza presto\nPranzo al sacco', notes: 'Portare la giacca' },
    { title: 'Rientro', date: '2031-08-03', stops: 'Pieno di benzina\nVolo' }]),
  ...list('places', [
    { name: 'Città', day: 'Giorno 1', lat: 64.14, lon: -21.93, img: 'img/p01.jpg', time: '2 ore', desc: 'Una città' },
    { name: 'Cascata alta', day: 'Giorno 2', lat: 63.61, lon: -19.99, img: 'img/p07.jpg', credit: 'https://example.org/foto', time: '45 min', desc: 'Prima riga\nSeconda riga', tips: 'Un consiglio\nUn altro', more: 'La storia', parking: 'A pagamento', link: 'https://example.org' },
    { name: 'Cascata larga', day: '2', lat: '63.53', lon: '-19.51', time: '1 ora', at: '11:40' },
    { name: 'Canyon segreto', day: 'Giorno 2', lat: 63.77, lon: -18.17, gem: true },
    { name: LONG, day: 'Giorno 2', lat: 63.42, lon: -19.01, time: 'Da 30 minuti a una mezza giornata intera' },
    { name: 'Lontano', lat: 65.68, lon: -18.09 }]),
  ...list('hikes', [{ name: 'Sentiero', day: 'Giorno 2', lat: 64.02, lon: -21.21, km: 7, gain: 250, level: 'Facile', start: 'Parcheggio', safety: 'Attenzione al vento' }]),
  ...list('tasks', [{ text: 'Comprare la mappa' }, { text: 'Già fatto', done: true }, { text: 'Prenotare il bus', due: '2031-06-01', cost: 90, who: 'Anna' }, { text: 'Carta con PIN', due: '2031-05-01' }, { text: 'Assicurazione' }]),
  ...list('stays', [{ name: 'Casa sul porto', area: 'Sud', type: 'Cottage', status: 'Prenotato', nights: 2, price: 240 }, { name: 'Ostello', area: 'Nord', status: 'Idea' }]),
  ...list('pack', [{ item: 'Cavalletto', who: 'Bruno', cat: 'Fotografia' }, { item: 'Passaporto', who: 'Anna', cat: 'Documenti' }, { item: 'Scarponi', who: 'Tutti', cat: 'Abbigliamento' }, { item: 'Giacca', who: 'Bruno', cat: 'Abbigliamento' }]),
  ...list('shop', [{ item: 'Maglione', who: 'Tutti', cat: 'Ricordi', price: 'circa 150 €', where: 'Mercato', why: 'Scalda' }, { item: 'Adattatore', who: 'Tutti', cat: 'Prima di partire' }]),
  ...list('costs', [{ desc: 'Auto', amount: 300, cur: 'EUR', payer: 'Anna', cat: 'Auto', date: '2031-08-01' }, { desc: 'Cena', amount: 3000, cur: 'ISK', payer: 'Bruno', split: 'Anna\nBruno', cat: 'Cibo', date: '2031-08-02' }]),
  ...list('ideas', [{ text: 'Bagno caldo\nVicino alla città', by: 'Bruno' }]),
  ...list('diary', [{ day: 'days1', text: 'Arrivati tardi ma felici', by: 'Bruno' }]),
  ...list('guide', [{ title: 'Guidare', body: 'Fari sempre accesi\nLimiti su https://example.org/limiti.' }, { title: 'Soldi', body: 'Carta ovunque' }]),
  ...list('contacts', [{ name: 'Soccorso stradale', role: 'Auto ferma', phone: '+354 555 01 23 (giorno e notte)', email: 'aiuto@example.org' }, { name: 'Ufficio turistico', addr: 'Piazza 1' }]),
  ...list('variants', [{ name: 'Giro corto', swap: 'Giorno 2', when: 'Se piove', plan: 'Solo le cascate', pros: 'Meno strada', cons: 'Niente canyon', stops: 'cascata ALTA\nCascata larga\nPosto che non c\'è' }]),
] })
/* Tratti di strada: gli id sono quelli veri dell'ente islandese, gli stati sono inventati. */
const way = (IdButur: number, FulltNafnButs: string, AstandYfirbord: string | null, AstandLysingEn = '', AstandVidbotaruppl: string | null = null) => ({ IdButur, FulltNafnButs, AstandYfirbord, AstandVidbotaruppl, AstandLysingEn, FrkvLysingEn: null, AsthungiLysingEn: null, DagsKeyrtUt: '2031-08-01T19:50:00Z' })
const ROADS = [way(1302240037, 'Landmannalaugavegur', 'OFAERT_ANNAD', 'Impassable'), way(226070037, 'Hrauneyjar', 'GREIDFAERT', 'Easily passable'), way(913040037, 'Sigalda', 'NYTT', 'Mountain vehicles only'), way(901410037, 'Dyrhólaey', 'GREIDFAERT', 'Easily passable', 'ALLUR_AKSTUR_BANN'),
  way(912070037, 'Breiðamerkursandur', 'HALKA', 'Slippery'), way(902100037, 'Árnes', null), way(7, 'Kjalvegur: Bláfell - Hveravellir', 'HALKA', 'Slippery', 'SKAFRENNINGUR')]
export const lisbon = (): Box => ({ votes: [], photos: [], items: [
  { col: 'trip', id: 'info', o: 0, data: { name: 'Lisbona', start: '2032-04-10', end: '2032-04-12', members: 'Anna\nAmico 2' } },
  ...list('days', [{ title: 'Alfama', date: '2032-04-10' }]), ...list('places', [{ name: 'Torre', day: 'Giorno 1', lat: 38.69, lon: -9.21 }])] })

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-expose-headers': '*' }
async function fake(ctx: BrowserContext, server: Server) {
  const json = (r: any, body: unknown, status = 200) => r.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(body) })
  await ctx.route((u) => u.hostname !== 'localhost', (r) => r.abort()) // niente di vero viene mai raggiunto; le regole sotto vincono
  await ctx.routeWebSocket(/realtime/, () => {})
  await ctx.route(/rest\/v1\/rpc\//, async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors })
    if (server.down) return r.abort('internetdisconnected')
    const b = r.request().postDataJSON() || {}
    let fn = r.request().url().match(/rpc\/(\w+)/)![1]!
    server.calls.push({ fn, ...b })
    if (b.k !== KEY) return fn === 'check_code' ? json(r, false) : json(r, { code: '28000', message: 'codice non valido' }, 403)
    if (fn === 'check_code') return json(r, true)
    if (server.fail && (fn === server.fail || JSON.stringify(b).includes(server.fail))) return json(r, { code: '22000', message: 'valore non valido' }, 400)
    if (fn === 'trips') return json(r, Object.keys(server.trips).sort().flatMap((trip) => server.trips[trip]!.items.filter((i) => i.col === 'trip' && i.id === 'info').map((i) => ({ trip, data: i.data }))))
    const all = Object.values(server.trips), pic = all.flatMap((t) => t.photos).find((p) => p.id === b.p_id)
    if (fn === 'set_photo_cap') { if (pic) pic.cap = b.p_cap; return json(r, null) }
    if (fn === 'del_photo') { for (const t of all) t.photos = t.photos.filter((p) => p !== pic); return json(r, pic?.path ?? null) }
    const old = ({ get_state: 'trip_state', put_item: 'trip_put', del_item: 'trip_del', set_vote: 'trip_vote', join_member: 'trip_join' } as Record<string, string>)[fn]
    const S = (server.trips[old ? ISL : b.p_trip] ||= { items: [], votes: [], photos: [] })
    fn = old || fn
    if (fn === 'trip_state') {
      const snap = JSON.parse(JSON.stringify(S)) // letto adesso, consegnato in ritardo quando la prova lo chiede
      if (server.slow) { const ms = server.slow; server.slow = 0; await new Promise((z) => setTimeout(z, ms)) }
      return json(r, snap)
    }
    const same = (x: Row) => x.col === b.p_col && x.id === b.p_id
    if (fn === 'trip_put') {
      const x = S.items.find(same)
      if (x) { Object.assign(x.data, b.p_patch); x.o = b.p_o ?? x.o } else S.items.push({ col: b.p_col, id: b.p_id, o: b.p_o ?? 0, data: b.p_patch })
    }
    if (fn === 'trip_del') { S.items = S.items.filter((x) => !same(x)); S.votes = S.votes.filter((v) => !(v.col === b.p_col && v.item === b.p_id)) }
    if (fn === 'trip_vote') { S.votes = S.votes.filter((v) => !(v.col === b.p_col && v.item === b.p_item && v.member === b.p_member)); if (b.p_on) S.votes.push({ col: b.p_col, item: b.p_item, member: b.p_member }) }
    if (fn === 'trip_photo') { const id = 'foto' + (S.photos.length + 1); S.photos.unshift({ id, path: b.p_path, col: b.p_col, item: b.p_item, label: b.p_label, by: b.p_by, cap: '', day: '2031-08-02' }); return json(r, id) }
    if (fn === 'trip_join') {
      const info = S.items.find((x) => x.id === 'info')!.data, names = info.members.split('\n')
      const known = names.find((n: string) => n.toLowerCase() === b.p_name.toLowerCase())
      if (!known) info.members = info.members.replace(/Amico \d/, b.p_name)
      return json(r, known || b.p_name)
    }
    if (server.lost === fn) { server.lost = ''; return r.abort('connectionreset') } // salvato, ma la risposta si perde
    return json(r, null)
  })
  await ctx.route(/storage\/v1/, (r) => {
    const q = r.request(), path = q.url().split('/object/photos/')[1]
    if (server.down) return r.abort()
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...cors, 'access-control-allow-methods': '*' } })
    if (q.method() === 'GET') return r.fulfill({ path: 'public/img/p02.jpg', headers: cors })
    if (q.method() === 'DELETE') { const gone: string[] = q.postDataJSON().prefixes; server.files = server.files.filter((f) => !gone.includes(f)); return json(r, []) }
    if (server.upload !== 'ok') { if (server.upload === 'once') server.upload = 'ok'; return r.abort('connectionreset') }
    server.files.push(path!)
    return json(r, { Key: path, Id: 'x' })
  })
  await ctx.route(/router\.project-osrm\.org/, (r) => {
    if (server.down || server.noRoad) return r.abort()
    const pts = r.request().url().match(/driving\/([^?]+)/)![1]!.split(';').map((s) => s.split(',').map(Number))
    return json(r, { code: 'Ok', routes: [{ legs: pts.slice(1).map((p, i) => ({ distance: 29400, steps: [{ geometry: { coordinates: [pts[i], p] } }] })) }] })
  })
  await ctx.route(/\/dati\/strade/, (r) => (server.down ? r.abort() : json(r, server.roads)))
  await ctx.route(/services\.swpc\.noaa\.gov/, (r) => {
    if (server.down) return r.abort()
    if (/\.jpg/.test(r.request().url())) return r.fulfill({ path: 'public/img/p02.jpg', headers: cors })
    const from = Date.parse((server.now || '2031-08-02').slice(0, 10)) - 864e5, rows = Array.from({ length: 32 }, (_, i) => ({ time_tag: new Date(from + i * 108e5).toISOString().slice(0, 19), kp: server.kp, observed: 'predicted', noaa_scale: null }))
    return json(r, server.oldKp ? [['time_tag', 'kp'], ...rows.map((x) => [x.time_tag.replace('T', ' '), String(x.kp)])] : rows)
  })
  await ctx.route(/api\.open-meteo\.com/, (r) => {
    const q = new URL(r.request().url()).searchParams, lat = Number(q.get('latitude')), timezone = lat > 69 ? 'Europe/Oslo' : lat < 50 ? 'Europe/Lisbon' : 'Atlantic/Reykjavik'
    if (q.has('hourly')) {
      if (server.down) return r.abort()
      const from = Date.parse((server.now || '2031-08-02').slice(0, 10)) / 1000, time = Array.from({ length: 24 * 16 }, (_, i) => from + i * 3600)
      return json(r, { timezone, hourly: { time, cloud_cover: time.map(() => server.cloud[lat.toFixed(1)] ?? 20) } })
    }
    server.weather++
    if (server.down) return r.abort()
    return json(r, { timezone, daily: { weather_code: [61], temperature_2m_max: [12.4], temperature_2m_min: [6.1], precipitation_sum: [2], precipitation_probability_max: [40], wind_speed_10m_max: [8], wind_gusts_10m_max: [14] } })
  })
}

// k = sha256('islanda2027|prova'): il codice delle prove è "prova"
export const KEY = '032e9660136cedf5d479863972fd4492f5b7f664a521ef35f1f57c0dcca8fb46'
/* `server` è il database finto: si cambia prima di aprire una pagina. `inside: false` parte dall'ingresso. `at` è l'ora finta. */
export const test = base.extend<{ inside: boolean; at: string; server: Server }>({
  inside: [true, { option: true }],
  at: ['', { option: true }],
  server: async ({ at }, use) => { await use({ trips: { [ISL]: iceland() }, calls: [], down: false, fail: '', slow: 0, lost: '', noRoad: false, weather: 0, files: [], upload: 'ok', now: at, cloud: {}, kp: 4, oldKp: false, roads: ROADS }) },
  page: async ({ page, context, server, inside, at }, use) => {
    await fake(context, server)
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => { if (/Content Security|Refused to|same key|act\(/i.test(m.text())) errors.push(m.text()) })
    if (at) await page.clock.setFixedTime(new Date(at))
    if (inside) await enter(page)
    await use(page)
    expect(errors, 'errori nella pagina o servizi bloccati dalla Content-Security-Policy').toEqual([])
  },
})
/* Entra come farebbe chi ha già usato il sito: il codice sta già nell'archivio del telefono. */
export const enter = (page: Page) => page.addInitScript((k) => { if (!sessionStorage.getItem('dentro')) { sessionStorage.setItem('dentro', '1'); localStorage.setItem('isl-k', k); localStorage.setItem('isl-me', 'Anna') } }, KEY)
export const sent = (server: Server, fn: string) => server.calls.filter((c) => c.fn === fn)
export { expect }

/* Una tessera finta: di norma le prove non ne ricevono. */
export const tilesOn = (page: Page) => page.context().route(/tile\.openstreetmap\.org/, (r) => r.fulfill({ path: 'public/icons/basalto-192.png', contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } }))
