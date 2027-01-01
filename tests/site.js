/* Test site: invented data (this repository is public, never put the real trip here) and every outside service faked. */
import { test as base, expect } from '@playwright/test'

const list = (col, rows) => rows.map((data, i) => ({ col, id: col + (i + 1), o: i + 1, data }))
const data = () => [
  { col: 'trip', id: 'info', o: 0, data: { name: 'Viaggio di prova', start: '2031-08-01', end: '2031-08-03', rate: 150, budget: 1000, members: 'Anna\nBruno\nAmico 3\nAmico 4' } },
  ...list('days', [
    { title: 'Primo giorno', date: '2031-08-01', base: 'Reykjavik', drive: '1 ora', stops: 'Prima tappa\nSeconda tappa', route: 'Keflavík, Reykjavík' },
    { title: 'Secondo giorno', date: '2031-08-02', base: 'Vík', stops: 'Cascata\nSpiaggia' },
    { title: 'Terzo giorno', date: '2031-08-03', stops: 'Rientro' }]),
  ...list('places', [
    { name: 'Città', day: 'Giorno 1', lat: '64.14', lon: '-21.93', area: 'Capitale', img: 'img/p01.jpg', credit: 'https://example.org', desc: 'Una città', tips: 'Un consiglio', more: 'Un approfondimento', time: '2 ore' },
    { name: 'Cascata', day: 'Giorno 2', lat: '63.53', lon: '-19.51', time: '1 ora' },
    { name: 'Spiaggia', day: 'Giorno 3', lat: '63.40', lon: '-19.04' },
    { name: 'Canyon segreto', day: 'Giorno 2', lat: '63.77', lon: '-18.17', gem: true },
    { name: 'Lontano', lat: '65.68', lon: '-18.09' }]),
  ...list('hikes', [{ name: 'Sentiero', day: 'Giorno 2', lat: '64.02', lon: '-21.21', km: '7', level: 'Facile', start: 'Parcheggio', safety: 'Attenzione al vento', more: 'Altri dettagli' }]),
  ...list('stays', [{ name: 'Casa', area: 'Sud', type: 'Cottage', nights: 2, price: 400, status: 'Prenotato' }, { name: 'Casa scartata', area: 'Nord', notes: 'Troppo lontana', status: 'Scartato' }]),
  ...list('tasks', [{ text: 'Prenotare', cost: 100 }, { text: 'Già fatto', done: true }]),
  ...list('pack', [{ item: 'Giacca', cat: 'Abbigliamento', who: 'Tutti' }, { item: 'Scarponi', cat: 'Escursioni', who: 'Tutti' }]),
  ...list('guide', [{ title: 'Emergenze', body: 'Chiamare il 112\nSito https://safetravel.is.' }]),
  ...list('contacts', [{ name: 'Soccorso', role: 'Emergenza', phone: '112' }]),
  ...list('ideas', [{ text: 'Una idea', by: 'Anna' }]),
  ...list('variants', [{ name: 'Giro corto', when: 'Se piove', swap: 'Giorno 2', plan: 'Uno\nDue', pros: 'Breve', cons: 'Meno cose', stops: 'Città\nCanyon segreto' }]),
  ...list('shop', [{ item: 'Mappa', cat: 'Prima di partire', who: 'Tutti', why: 'Serve' }, { item: 'Skyr', cat: 'Da assaggiare' }]),
]

const cors = { 'access-control-allow-origin': '*' }
async function fake(ctx, server) {
  const json = (r, body, status = 200) => r.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(body) })
  await ctx.route((u) => u.hostname !== 'localhost', (r) => r.abort()) // nothing real is ever reached; later routes win
  await ctx.routeWebSocket(/realtime/, () => {})
  await ctx.route(/rest\/v1\/rpc\//, async (r) => {
    if (server.down) return r.abort('internetdisconnected')
    const fn = r.request().url().match(/rpc\/(\w+)/)[1], b = r.request().postDataJSON() || {}, S = server.state
    server.calls.push(fn)
    if (server.fail === fn) return json(r, { code: 'X', message: 'no' }, 400)
    if (fn === 'get_state') {
      const snap = JSON.parse(JSON.stringify(S)) // taken now, delivered late when the test asks
      if (server.slow) { const ms = server.slow; server.slow = 0; await new Promise((z) => setTimeout(z, ms)) }
      return json(r, snap)
    }
    if (fn === 'put_item') {
      const x = S.items.find((i) => i.col === b.p_col && i.id === b.p_id)
      if (x) { Object.assign(x.data, b.p_patch); x.o = b.p_o ?? x.o } else S.items.push({ col: b.p_col, id: b.p_id, o: b.p_o ?? 0, data: b.p_patch })
    }
    if (fn === 'del_item') { S.items = S.items.filter((i) => !(i.col === b.p_col && i.id === b.p_id)); S.votes = S.votes.filter((v) => !(v.col === b.p_col && v.item === b.p_id)) }
    if (fn === 'set_vote') { S.votes = S.votes.filter((v) => !(v.col === b.p_col && v.item === b.p_item && v.member === b.p_member)); if (b.p_on) S.votes.push({ col: b.p_col, item: b.p_item, member: b.p_member }) }
    if (fn === 'join_member') { const info = S.items.find((x) => x.id === 'info').data; info.members = info.members.replace('Amico 3', b.p_name); return json(r, b.p_name) }
    return json(r, true)
  })
  await ctx.route(/storage\/v1/, (r) => server.down ? r.abort() : r.fulfill({ path: 'public/img/p01.jpg', headers: cors }))
  await ctx.route(/router\.project-osrm\.org/, (r) => {
    const pts = r.request().url().match(/driving\/([^?]+)/)[1].split(';').map((s) => s.split(',').map(Number))
    return json(r, { code: 'Ok', routes: [{ legs: pts.slice(1).map((p, i) => ({ steps: [{ geometry: { coordinates: [pts[i], p] } }] })) }] })
  })
  await ctx.route(/api\.open-meteo\.com/, (r) => {
    const q = new URL(r.request().url()).searchParams
    if (q.has('hourly')) {
      const day = Date.parse(server.now.slice(0, 10)), time = Array.from({ length: 96 }, (_, i) => new Date(day + i * 36e5).toISOString().slice(0, 16)), all = (n) => time.map(() => n)
      return json(r, { hourly: { time, cloud_cover: all(20), cloud_cover_low: all(10), cloud_cover_high: all(20) } })
    }
    const one = { daily: { weather_code: [61], temperature_2m_max: [12.4], temperature_2m_min: [6.1], precipitation_sum: [2], precipitation_probability_max: [40], wind_speed_10m_max: [8], wind_gusts_10m_max: [14] } }
    const n = q.get('latitude').split(',').length
    return json(r, n > 1 ? Array(n).fill(one) : one)
  })
  await ctx.route(/\/dati\/strade/, (r) => {
    const seg = (IdButur, FulltNafnButs, AstandYfirbord, AstandLysingEn, more) => ({ IdButur, FulltNafnButs, AstandYfirbord, AstandLysingEn, AstandVidbotaruppl: null, FrkvLysingEn: null, AsthungiLysingEn: null, ...more })
    return json(r, [seg(1302240037, 'Landmannalaugavegur', 'OFAERT_ANNAD', 'Impassable'), seg(913040037, 'Sigalda - Landmannaleið', 'CODICE_NUOVO', 'Mountain vehicles only'), seg(226070037, 'Þjórsárdalsvegur - Hrauneyjar', 'GREIDFAERT', 'Easily passable'),
      seg(901410037, 'Dyrhólavegur', 'GREIDFAERT', 'Easily passable', { AstandVidbotaruppl: 'ALLUR_AKSTUR_BANN' }), seg(913130037, 'Kjalvegur: Bláfellsháls', 'HALKA', 'Slippery', { AstandVidbotaruppl: 'SKAFRENNINGUR' })])
  })
  await ctx.route(/planetary-k-index-forecast/, (r) => {
    const rows = Array.from({ length: 24 }, (_, i) => ({ time_tag: new Date(Date.parse(server.now.slice(0, 10)) + i * 108e5).toISOString().slice(0, 19), kp: 4 }))
    return json(r, server.oldKp ? [['time_tag', 'kp'], ...rows.map((x) => [x.time_tag.replace('T', ' '), String(x.kp)])] : rows)
  })
  await ctx.route(/overpass-api\.de/, (r) => json(r, { elements: [{ type: 'node', lat: 63.42, lon: -19, tags: { shop: 'supermarket', name: 'Negozio' } }] }))
}

/* `server` is the fake database: change it before opening a page. `inside: false` starts from the access screen. */
export const test = base.extend({
  inside: [true, { option: true }],
  server: async ({}, use) => use({ state: { items: data(), votes: [], photos: [] }, calls: [], now: new Date().toISOString() }),
  page: async ({ page, context, server, inside }, use) => {
    await fake(context, server)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => /Content Security|Refused to/i.test(m.text()) && errors.push(m.text()))
    if (inside) await page.addInitScript(() => { localStorage.setItem('isl-k', 'prova'); localStorage.setItem('isl-me', 'Anna') })
    await use(page)
    expect(errors, 'errori nella pagina o servizi bloccati dalla Content-Security-Policy').toEqual([])
  },
})
export { expect }
