import { useMemo, useSyncExternalStore } from 'react'
import { copyRows, type Pick } from './copy'
import { kv, outbox } from './kv'
import { extraOf, packOf, PACKS } from './packs'
import { forget, takeover } from './legacy'
import { keepPhotos } from './photos'
import { DAY_COLORS } from './plan'
import { keyFor, photoUrl, rpc, sb } from './remote'
import type { Box, Item, Row, Trip } from './types'
import { shrink } from './upload'
import { fold, isDate, lines, sha256, str, telOf, today, uid } from './util'

/* Lo stato dell'app, fuori da React. Regole: ogni modifica si vede subito e passa dalla coda; la coda parte in ordine e prima
   di ogni lettura; una lettura cominciata prima di una modifica si butta. */
type State = {
  status: 'boot' | 'locked' | 'loading' | 'ready' | 'error'
  k: string; me: string; trips: Trip[]
  trip: string; box: Box | null; syncedAt: number; missing: boolean
  offline: boolean; pending: number; toast: { text: string; undo?: () => void } | null
}
let S: State = { status: 'boot', k: '', me: '', trips: [], trip: '', box: null, syncedAt: 0, missing: false, offline: false, pending: 0, toast: null }
const subs = new Set<() => void>()
const set = (p: Partial<State>) => { S = { ...S, ...p }; subs.forEach((f) => f()) }
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useStore = () => useSyncExternalStore(subscribe, () => S)

const delivered = new Set<IDBValidKey>() // righe arrivate al server ma che l'archivio non riesce a togliere: non si rimandano
let writes = 0, busy = 0, join = '', hide = 0, ending: (() => void) | undefined, saving: Promise<unknown> = Promise.resolve(), chan: ReturnType<typeof sb.channel> | null = null
const ping = () => { chan?.send({ type: 'broadcast', event: 'changed', payload: {} }) }
/* `end`: cosa fare quando l'Annulla non si può più toccare. */
export function say(text: string, undo?: () => void, end?: () => void) {
  settled(); ending = end
  set({ toast: { text, undo } }); clearTimeout(hide)
  hide = window.setTimeout(() => { set({ toast: null }); settled() }, undo ? 8000 : 3500)
}
function settled() { const f = ending; ending = undefined; f?.() }
export function undo() { const f = S.toast?.undo; ending = undefined; say('Ripristinato'); f?.() }

const toTrip = (id: string, d: Record<string, unknown>): Trip => { const pack = packOf(id, d); return { id, name: str(d.name) || id, start: isDate(d.start) ? d.start : undefined, end: isDate(d.end) ? d.end : undefined,
  members: lines(d.members), budget: Number(d.budget) || undefined, rate: Number(d.rate) || undefined, currency: str(d.currency).toUpperCase() || PACKS[pack]?.currency, pack: pack || undefined, archived: !!d.archived,
  color: DAY_COLORS.find((c) => c === d.color), cover: /^(foto:[\w/.-]+|img\/[\w.-]+)$/.test(str(d.cover)) ? str(d.cover) : undefined, extra: extraOf(pack, d), sos: telOf(d.sos) || '112' } }
const save = () => { if (S.trip && S.box) kv.set('state:' + S.trip, { box: S.box, at: S.syncedAt }) }

/* ---- invio ---- */
let flushing: Promise<boolean> | null = null
/* true: niente più in attesa. Con due schede aperte ne invia una sola alla volta. */
function flush() {
  const job = async () => {
    let sent = 0
    const was = S.offline
    for (;;) {
      const rest = (await outbox.all()).filter((c) => !delivered.has(c.key)), c = rest[0]
      if (!c) break
      const r = await rpc(c.fn, { k: S.k, ...c.args })
      if (r.denied) { lockOut(); return false }
      if (r.later) { set({ pending: rest.length, offline: true }); return false }
      if (!(await outbox.del(c.key))) delivered.add(c.key)
      if (c.fn === 'del_photo' && r.data) dropFile(r.data)
      if (r.error) { say('Una modifica non è stata salvata: ' + r.error); queueMicrotask(refresh) }
      sent++
    }
    set({ pending: 0 })
    if (sent) { ping(); if (was && !S.toast) say('Modifiche inviate') }
    return true
  }
  return (flushing ||= (navigator.locks ? navigator.locks.request('viaggi-coda', job) : job()).catch(() => false).finally(() => { flushing = null }) as Promise<boolean>)
}

/* ---- lettura ---- */
let reading: Promise<void> | null = null, again = false
export function refresh(): Promise<void> {
  if (reading) { again = true; return reading }
  return (reading = (async () => { do { again = false; await read() } while (again) })().finally(() => { reading = null }))
}
async function read() {
  if (!S.k) return
  const fail = () => set({ offline: true, status: S.status === 'loading' && !S.trips.length ? 'error' : S.status })
  if (!(await flush())) return S.k ? fail() : undefined
  await saving
  const at = writes, trip = S.trip
  const [ts, st] = await Promise.all([rpc('trips', { k: S.k }), trip ? rpc('trip_state', { k: S.k, p_trip: trip }) : null])
  if (ts.denied || st?.denied) return lockOut()
  if (st?.error && !st.later && !S.box) set({ missing: true }) // il server ha risposto: quel viaggio non esiste
  if (ts.error || st?.error) return fail()
  if (busy || writes !== at || S.trip !== trip) { again = true; return }
  const trips = (ts.data as { trip: string; data: Record<string, unknown> }[]).map((t) => toTrip(t.trip, t.data))
  set({ trips, status: 'ready', offline: false, syncedAt: Date.now(), ...(st && { box: st.data as Box, missing: !trips.some((t) => t.id === trip) }) })
  kv.set('trips', trips); save(); forget()
  if (st && import.meta.env.PROD) keepPhotos(st.data)
  if (join && trip && !S.missing) {
    const r = await rpc('trip_join', { k: S.k, p_trip: trip, p_name: join })
    if (r.later) return
    if (r.error) say('Nome non aggiunto ai partecipanti: ' + r.error)
    else { setMe(r.data || join); ping(); again = true }
    join = ''; kv.set('join', null)
  }
}

/* ---- accesso ---- */
function lockOut() {
  if (chan) { sb.removeChannel(chan); chan = null }
  forget(true); kv.clear(); caches?.delete('foto-v1')
  set({ status: 'locked', k: '', trips: [], trip: '', box: null })
}
export const lock = lockOut // le modifiche in attesa restano nella coda e partono al prossimo ingresso
export function setMe(me: string) { set({ me }); kv.set('me', me) }

async function start(k: string) {
  set({ k, me: (await kv.get<string>('me')) || '', trips: (await kv.get<Trip[]>('trips')) || [], pending: (await outbox.all().catch(() => [])).length })
  join = (await kv.get<string>('join')) || ''
  set({ status: S.trips.length ? 'ready' : 'loading' })
  refresh()
  chan = sb.channel('trip-' + (await sha256('chan|' + k)).slice(0, 24)).on('broadcast', { event: 'changed' }, () => { refresh() }).subscribe()
}
export async function unlock(code: string, name: string): Promise<'ok' | 'wrong' | 'offline'> {
  const k = await keyFor(code), r = await rpc('check_code', { k })
  if (r.error) return 'offline'
  if (!r.data) return 'wrong'
  await kv.set('k', k)
  if (name.trim()) { await kv.set('me', name.trim()); await kv.set('join', name.trim()) }
  await start(k)
  return 'ok'
}
export async function boot() {
  await takeover(async (box, at) => {
    const id = 'islanda-2027', info = box.items.find((i) => i.col === 'trip' && i.id === 'info')
    if (info && await kv.set('state:' + id, { box, at })) await kv.set('trips', [toTrip(id, info.data)])
  })
  const k = await kv.get<string>('k')
  if (k) start(k); else set({ status: 'locked' })
  const wake = () => { if (document.visibilityState === 'visible') refresh() }
  document.addEventListener('visibilitychange', wake); addEventListener('online', () => { refresh().then(() => { if (S.offline && navigator.onLine) refresh() }) }); // un invio già in corso può fallire proprio mentre torna la rete
  addEventListener('offline', () => set({ offline: true }))
  setInterval(wake, 30000)
  navigator.storage?.persist?.().catch(() => {}) // chiede al telefono di non buttare i dati quando serve spazio
}

export async function openTrip(id: string) {
  if (S.trip === id) return
  clearTimeout(hide); settled()
  set({ trip: id, box: null, missing: false, toast: null }) // un Annulla rimasto lì agirebbe sul viaggio nuovo
  const c = await kv.get<{ box: Box; at: number }>('state:' + id)
  if (S.trip === id && !S.box && c) set({ box: c.box, syncedAt: c.at })
  refresh()
}

/* ---- modifiche ---- */
async function write(fn: string, args: object, change: (b: Box) => Box) {
  const trip = S.trip, full = { p_trip: trip, ...args }
  writes++; busy++
  try {
    if (S.box) set({ box: change(S.box) })
    if (await outbox.add(fn, full)) { set({ pending: S.pending + 1 }); save() }
    else { // telefono pieno: o arriva subito al server, dopo quelle già in coda, o non è salvata
      const r = (await flush()) ? await rpc(fn, { k: S.k, ...full }) : { error: 'in coda' }
      if (r.error) {
        say('Memoria del telefono piena: modifica non salvata')
        const c = await kv.get<{ box: Box }>('state:' + trip)
        if (c && S.trip === trip) set({ box: c.box })
        return false
      }
    }
  } finally { busy--; writes++ }
  send()
  return true
}
const send = () => flush().then((ok) => ok && flush()).then((ok) => { if (!ok && S.k && !S.toast) say('Salvato sul telefono: lo invio appena torna la rete') })
const list = (t: Trip) => { const trips = [...S.trips.filter((x) => x.id !== t.id), t]; set({ trips }); return kv.set('trips', trips) }

const swap = (b: Box, col: string, id: string, f: (r: Row | undefined) => Row | null): Box => {
  const i = b.items.findIndex((r) => r.col === col && r.id === id), r = f(b.items[i])
  return { ...b, items: r ? (i < 0 ? [...b.items, r] : b.items.map((x, j) => (j === i ? r : x))) : b.items.filter((_, j) => j !== i) }
}
async function put(col: string, id: string, patch: Record<string, unknown>, o?: number) {
  const ok = await write('trip_put', { p_col: col, p_id: id, p_patch: patch, p_o: o ?? null }, (b) => swap(b, col, id, (r) => ({ col, id, o: o ?? r?.o ?? 0, data: { ...r?.data, ...patch } })))
  if (ok && col === 'trip') { const info = S.box?.items.find((r) => r.col === col && r.id === id); if (info) list(toTrip(S.trip, info.data)) } // l'elenco dei viaggi cambia anche senza rete
  return ok
}
const vote = (col: string, item: string, member: string, on: boolean) =>
  write('trip_vote', { p_col: col, p_item: item, p_member: member, p_on: on }, (b) => ({ ...b, votes: [...b.votes.filter((v) => !(v.col === col && v.item === item && v.member === member)), ...(on ? [{ col, item, member }] : [])] }))
async function add(col: string, data: Record<string, unknown>) {
  const id = uid(), o = Math.max(0, ...S.box!.items.filter((r) => r.col === col).map((r) => r.o)) + 1
  return (await put(col, id, data, o)) ? id : null
}
async function del(col: string, id: string, quiet = false) {
  const row = S.box?.items.find((r) => r.col === col && r.id === id), votes = S.box?.votes.filter((v) => v.col === col && v.item === id) || []
  if (!row || !(await write('trip_del', { p_col: col, p_id: id }, (b) => ({ ...swap(b, col, id, () => null), votes: b.votes.filter((v) => !votes.includes(v)) }))) || quiet) return
  say('Eliminato', () => { put(col, id, row.data, row.o); votes.forEach((v) => vote(col, id, v.member, true)) },
    col === 'costs' ? () => receipts(id) : undefined)
}
/* Gli scontrini di una spesa che non c'è più: nessuna pagina li mostra. Passano dalla coda, e il file se ne va quando il server risponde. */
async function receipts(item: string) {
  const mine = S.box?.photos.filter((p) => p.col === 'costs' && p.item === item) ?? []
  if (!mine.length || !(await outbox.addAll(mine.map((p) => ({ fn: 'del_photo', args: { p_id: p.id } }))))) return
  set({ pending: S.pending + mine.length }); editPhotos((ps) => ps.filter((p) => !mine.includes(p))); send()
}
/* Scambia di posto una voce con la sua vicina nell'elenco dato. */
function move(col: string, list: Item[], id: string, step: 1 | -1) {
  const i = list.findIndex((x) => x.id === id), a = list[i], b = list[i + step]
  if (a && b) a.o === b.o ? put(col, a.id, {}, b.o + step * 0.001) : (put(col, a.id, {}, b.o), put(col, b.id, {}, a.o)) // due telefoni possono aver dato lo stesso posto
}

/* ---- viaggi ---- */
/* Un viaggio qualsiasi, anche se non è quello aperto. null: non è sul telefono e non c'è rete. */
export async function boxOf(trip: string): Promise<Box | null> {
  if (trip === S.trip && S.box) return S.box
  const r = S.pending ? null : await rpc('trip_state', { k: S.k, p_trip: trip }) // con modifiche in attesa la copia sul telefono è più recente
  return (r?.data as Box) ?? (await kv.get<{ box: Box }>('state:' + trip))?.box ?? null
}
const puts = (trip: string, rows: Row[]) => rows.map((r) => ({ fn: 'trip_put', args: { p_trip: trip, p_col: r.col, p_id: r.id, p_patch: r.data, p_o: r.o } }))
/* Tutto insieme nella coda, con i dati generali per ultimi: gli altri lo vedono solo quando è intero. */
export async function createTrip(info: Record<string, unknown>, from?: { box: Box; pick: Pick }): Promise<string | null> {
  const name = fold(info.name).replace(/[^a-z0-9]+/g, '-').slice(0, 24).replace(/^-|-$/g, '') || 'viaggio', id = `${name}-${Math.random().toString(36).slice(2, 6).padEnd(4, '0')}`
  const items = [...(from ? copyRows(from.box, from.pick) : []), { col: 'trip', id: 'info', o: 0, data: info }]
  writes++; busy++
  try {
    if (!(await outbox.addAll(puts(id, items)))) { say('Memoria del telefono piena: viaggio non creato'); return null }
    set({ pending: S.pending + items.length })
    await Promise.all([list(toTrip(id, info)), kv.set('state:' + id, { box: { items, votes: [], photos: [] }, at: 0 })])
  } finally { busy--; writes++ }
  send()
  return id
}
/* Porta una sezione del gruppo in un viaggio che c'è già. */
export async function copyTo(trip: string, pick: Pick): Promise<boolean> {
  const rows = copyRows(S.box!, pick)
  if (!(await outbox.addAll(puts(trip, rows)))) { say('Memoria del telefono piena: sezione non copiata'); return false }
  const had = await kv.get<{ box: Box; at: number }>('state:' + trip)
  if (had) await kv.set('state:' + trip, { ...had, box: { ...had.box, items: [...had.box.items, ...rows] } })
  set({ pending: S.pending + rows.length }); send()
  return true
}

/* ---- foto: passano solo con la rete, non dalla coda ---- */
export type Target = { col?: string; item?: string; label?: string }
const store = () => sb.storage.from('photos')
const within = <T,>(job: Promise<T>) => Promise.race([job, new Promise<never>((_, no) => { setTimeout(no, 90000, new Error('troppo lento')) })])
const editPhotos = (f: (ps: Box['photos']) => Box['photos']) => { writes++; if (S.box) set({ box: { ...S.box, photos: f(S.box.photos) } }); save() }
export async function upload(files: File[], { col = '', item = '', label = '' }: Target, step?: (n: number) => void) {
  const trip = S.trip, k = S.k, failed: string[] = [], unsure: string[] = [], folder = await sha256('folder|' + k)
  for (const [n, f] of files.entries()) {
    step?.(n + 1)
    const pic = await shrink(f), path = `${folder}/${uid()}.jpg`, bad = () => { failed.push(f.name) }
    if (!pic) { bad(); continue }
    try { if ((await within(store().upload(path, pic, { contentType: 'image/jpeg' }))).error) { bad(); continue } } catch { bad(); continue }
    const r = await rpc('trip_photo', { k, p_trip: trip, p_path: path, p_col: col, p_item: item, p_label: label, p_by: S.me })
    if (r.later) { unsure.push(f.name); continue } // senza risposta può essere stata registrata: il file resta, e la lettura dopo la mostra
    if (r.error) { bad(); store().remove([path]); continue }
    if (S.trip === trip) editPhotos((ps) => [{ id: r.data, path, col, item, label, by: S.me, cap: '', day: today() }, ...ps.filter((p) => p.id !== r.data)])
  }
  if (failed.length < files.length) ping()
  refresh()
  return { ok: files.length - failed.length - unsure.length, failed, unsure }
}
export async function caption(id: string, cap: string) {
  const was = S.box?.photos.find((p) => p.id === id)?.cap ?? '', put = (cap: string) => editPhotos((ps) => ps.map((p) => (p.id === id ? { ...p, cap } : p)))
  put(cap)
  const job = rpc('set_photo_cap', { k: S.k, p_id: id, p_cap: cap }); saving = job // una lettura fatta intanto riporterebbe quella vecchia
  const r = await job; writes++
  if (r.error) { put(was); say('Didascalia non salvata: «' + cap + '»') } else ping()
}
export async function removePhoto(id: string) {
  const r = await rpc('del_photo', { k: S.k, p_id: id })
  if (r.error) return say('Foto non eliminata. Riprova.')
  editPhotos((ps) => ps.filter((p) => p.id !== id)); ping()
  if (r.data) dropFile(r.data)
}
const dropFile = (path: string) => { store().remove([path]).catch(() => {}); caches?.open('foto-v1').then((c) => c.delete(photoUrl(path))).catch(() => {}) }

const groups = new WeakMap<Row[], Map<string, Item[]>>()
function byCol(rows: Row[]) {
  let m = groups.get(rows)
  if (!m) {
    groups.set(rows, (m = new Map()))
    for (const r of rows) m.set(r.col, [...(m.get(r.col) || []), { ...r.data, id: r.id, o: r.o }])
    for (const l of m.values()) l.sort((a, b) => a.o - b.o)
  }
  return m
}
const EMPTY: Box = { items: [], votes: [], photos: [] }
/* Il viaggio aperto. Si usa solo dentro le pagine di un viaggio. */
export function useTrip() {
  const s = useStore(), box = s.box || EMPTY
  return useMemo(() => {
    const m = byCol(box.items), info = m.get('trip')?.find((i) => i.id === 'info')
    return { trip: info ? toTrip(s.trip, info) : s.trips.find((t) => t.id === s.trip) || toTrip(s.trip, {}),
      col: (c: string) => m.get(c) || [], votes: box.votes, photos: box.photos, me: s.me, offline: s.offline, pending: s.pending, syncedAt: s.syncedAt, put, add, del, vote, move, say }
  }, [box, s.trip, s.trips, s.me, s.offline, s.pending, s.syncedAt])
}
