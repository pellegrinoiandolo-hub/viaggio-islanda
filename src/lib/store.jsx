import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { daysTo, sha256, shrink, uid } from './util.js'

const URL = import.meta.env.VITE_SUPABASE_URL || 'https://osdhetytuawbqwqiraws.supabase.co'
const KEY = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_pRMkRCTGLF0j406AEkZAWQ_aEGPpUp0'
export const sb = createClient(URL, KEY, { auth: { persistSession: false } })
export const photoUrl = (path) => sb.storage.from('photos').getPublicUrl(path).data.publicUrl

const LS = { get: (k) => { try { return localStorage.getItem(k) } catch { return null } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); return true } catch { return false } } }
/* Offline: the last state is kept on the device, and changes made without network wait in an outbox. */
const cached = () => { try { return JSON.parse(LS.get('isl-state')) } catch { return null } }
const outbox = { get: () => { try { return JSON.parse(LS.get('isl-out') || '[]') } catch { return [] } }, set: (q) => LS.set('isl-out', q.length ? JSON.stringify(q) : null) }
const isNet = (e) => !navigator.onLine || (!e?.code && /failed to fetch|networkerror|network request failed|load failed/i.test(e?.message || '')) // database errors carry a code

export const keyFor = (code) => sha256('islanda2027|' + code.trim().toLowerCase())

const Ctx = createContext(null)
export const useTrip = () => useContext(Ctx)

export function TripProvider({ children }) {
  const [k, setK] = useState(() => LS.get('isl-k'))
  const [me, setMeState] = useState(() => LS.get('isl-me') || '')
  const [c0] = useState(() => (k ? cached() : null))
  const [items, setItems] = useState(c0?.items || [])
  const [votes, setVotes] = useState(c0?.votes || [])
  const [photos, setPhotos] = useState(c0?.photos || [])
  const [status, setStatus] = useState(k ? (c0 ? 'ready' : 'loading') : 'locked')
  const [offline, setOffline] = useState(false)
  const [pending, setPending] = useState(() => outbox.get().length)
  const [syncedAt, setSyncedAt] = useState(() => +LS.get('isl-sync') || 0)
  const flushing = useRef(null)
  const [join, setJoin] = useState(() => LS.get('isl-join') || '')
  const [toast, setToast] = useState(null) // { t: text, undo }
  const chan = useRef(null)
  const tt = useRef(0)
  const writes = useRef({ n: 0, busy: 0, again: false }) // a state read while a change was being saved is out of date

  const say = useCallback((t, undo) => { setToast({ t, undo }); clearTimeout(tt.current); tt.current = setTimeout(() => setToast(null), undo ? 8000 : 2600) }, [])

  const ping = () => chan.current?.send({ type: 'broadcast', event: 'changed', payload: {} })

  // Sends the changes made offline, in order. Returns false if the network is still missing.
  const flush = useCallback((key) => flushing.current ||= (async () => {
    let q = outbox.get(), sent = 0
    while (q.length) {
      const [fn, args] = q[0]
      const { error } = await sb.rpc(fn, { k: key, ...args })
      if (error && isNet(error)) { setPending(q.length); return false }
      if (error) say('Una modifica fatta senza rete non è stata salvata: ' + error.message)
      q = outbox.get().slice(1); outbox.set(q); sent++
    }
    setPending(0); if (sent) { ping(); say('Modifiche fatte senza rete inviate') }
    return true
  })().finally(() => { flushing.current = null }), [say])

  const load = useCallback(async (key = k) => {
    if (!key) return
    if (outbox.get().length && !(await flush(key))) { setOffline(true); return } // never overwrite changes still waiting to be sent
    const w = writes.current, at = w.n
    const { data, error } = await sb.rpc('get_state', { k: key })
    if (error) {
      if (/codice/.test(error.message)) { LS.set('isl-k', null); setK(null); setStatus('locked'); return }
      if (cached()) { setOffline(true); setStatus('ready') } else setStatus('error')
      return
    }
    if (w.busy) { w.again = true; return } // the save in progress reloads when it ends
    if (w.n !== at) return load(key)
    setItems(data.items); setVotes(data.votes); setPhotos(data.photos); setStatus('ready'); setOffline(false)
    const now = Date.now(); setSyncedAt(now); LS.set('isl-sync', String(now))
  }, [k, flush])

  useEffect(() => { if (status === 'ready' && k) LS.set('isl-state', JSON.stringify({ items, votes, photos })) }, [items, votes, photos, status, k])

  useEffect(() => {
    if (!k) return
    load(k)
    let alive = true
    sha256('chan|' + k).then((h) => {
      if (!alive) return
      const c = sb.channel('trip-' + h.slice(0, 24)).on('broadcast', { event: 'changed' }, () => load(k)).subscribe()
      chan.current = c
    })
    const onFocus = () => document.visibilityState === 'visible' && load(k)
    const onOnline = () => load(k), onOffline = () => setOffline(true)
    document.addEventListener('visibilitychange', onFocus); addEventListener('online', onOnline); addEventListener('offline', onOffline)
    const iv = setInterval(() => document.visibilityState === 'visible' && load(k), 30000)
    return () => { alive = false; document.removeEventListener('visibilitychange', onFocus); removeEventListener('online', onOnline); removeEventListener('offline', onOffline); clearInterval(iv); chan.current && sb.removeChannel(chan.current); chan.current = null }
  }, [k, load])

  // Runs a change; anything read from the server meanwhile is discarded and read again, so the change never flickers back.
  const saving = async (job) => {
    const w = writes.current; w.n++; w.busy++
    try { return await job() } finally { if (!--w.busy && w.again) { w.again = false; load() } }
  }
  const queue = (fn, args) => {
    writes.current.n++
    const q = [...outbox.get(), [fn, args]]
    if (!outbox.set(q)) { // storage full: say so rather than pretend the change is kept
      for (const x of ['isl-route', 'isl-poi', 'isl-meteo']) LS.set(x, null)
      if (!outbox.set(q)) { say('Memoria del telefono piena: modifica non salvata'); return null }
    }
    setPending(q.length)
    if (navigator.onLine) flush(k).then((ok) => (ok ? load() : setOffline(true)))
    else { setOffline(true); say('Salvato sul telefono: lo invio appena torna la rete') }
    return true
  }
  const call = (fn, args, ok) => saving(async () => {
    if (!navigator.onLine || outbox.get().length) return queue(fn, args) // keep the order of changes
    const { data, error } = await sb.rpc(fn, { k, ...args })
    if (error && isNet(error)) return queue(fn, args)
    if (error) { say('Non salvato: ' + error.message); load(); return null }
    if (ok) say(ok); ping(); return data ?? true
  })

  const api = useMemo(() => ({
    async unlock(code, name) {
      const key = await keyFor(code)
      const { data, error } = await sb.rpc('check_code', { k: key })
      if (error) return isNet(error) ? null : false
      if (!data) return false
      LS.set('isl-k', key); setK(key); setStatus('loading')
      if (name) { LS.set('isl-me', name); setMeState(name); LS.set('isl-join', name); setJoin(name) }
      return true
    },
    async lock() {
      if (outbox.get().length && !(await flush(k))) { say('Ci sono modifiche non ancora inviate: esci quando torna la rete'); return }
      for (const x of ['isl-k', 'isl-state', 'isl-out', 'isl-sync']) LS.set(x, null)
      if ('caches' in window) caches.delete('run-v1').catch(() => {}) // the group's photos kept for offline use
      setK(null); setItems([]); setVotes([]); setPhotos([]); setPending(0); setStatus('locked')
    },
    setMe(n) { LS.set('isl-me', n); setMeState(n) },
    async put(col, id, patch, o, ok = 'Salvato') {
      setItems((xs) => { const i = xs.findIndex((x) => x.col === col && x.id === id); const n = [...xs]
        if (i < 0) n.push({ col, id, o: o ?? 0, data: patch }); else n[i] = { ...n[i], o: o ?? n[i].o, data: { ...n[i].data, ...patch } }; return n })
      return call('put_item', { p_col: col, p_id: id, p_patch: patch, p_o: o ?? null }, ok)
    },
    async add(col, data) {
      const o = Math.max(0, ...items.filter((x) => x.col === col).map((x) => x.o)) + 1, id = uid()
      return (await api.put(col, id, data, o)) === null ? null : id // null: not saved
    },
    async del(col, id, quiet) {
      const it = items.find((x) => x.col === col && x.id === id), vs = votes.filter((v) => v.col === col && v.item === id) // the database drops the votes too
      setItems((xs) => xs.filter((x) => !(x.col === col && x.id === id)))
      if (await call('del_item', { p_col: col, p_id: id }) === null || quiet || !it) return
      say('Eliminato', async () => {
        if (await api.put(col, id, it.data, it.o, 'Ripristinato') === null) return
        setVotes((xs) => [...xs.filter((v) => !(v.col === col && v.item === id)), ...vs])
        for (const v of vs) await call('set_vote', { p_col: col, p_item: id, p_member: v.member, p_on: true })
      })
    },
    async move(col, id, dir) {
      const list = items.filter((x) => x.col === col).sort((a, b) => a.o - b.o), i = list.findIndex((x) => x.id === id), j = i + dir
      if (j < 0 || j >= list.length) return
      const a = list[i], b = list[j]
      const ao = a.o === b.o ? b.o + dir * 0.001 : b.o, bo = a.o // two people adding at once can give two items the same position
      setItems((xs) => xs.map((x) => x.col === col && x.id === a.id ? { ...x, o: ao } : x.col === col && x.id === b.id ? { ...x, o: bo } : x))
      await saving(async () => { await call('put_item', { p_col: col, p_id: a.id, p_patch: {}, p_o: ao }); await call('put_item', { p_col: col, p_id: b.id, p_patch: {}, p_o: bo }) })
    },
    async vote(col, item) {
      if (!me) { say('Scegli prima chi sei, in Impostazioni'); return }
      const on = !votes.some((v) => v.col === col && v.item === item && v.member === me)
      setVotes((vs) => on ? [...vs, { col, item, member: me }] : vs.filter((v) => !(v.col === col && v.item === item && v.member === me)))
      return call('set_vote', { p_col: col, p_item: item, p_member: me, p_on: on })
    },
    async upload(files, target = {}) {
      if (!navigator.onLine) { say('Per caricare le foto serve la rete'); return }
      const folder = await sha256('folder|' + k)
      let n = 0
      for (const f of files) {
        say(`Caricamento ${++n} di ${files.length}…`)
        const blob = await shrink(f), path = `${folder}/${uid()}.jpg`
        const { error } = await sb.storage.from('photos').upload(path, blob, { contentType: blob.type || 'image/jpeg' })
        if (error) { say('Foto non caricata: ' + error.message); return }
        const done = await call('add_photo', { p_path: path, p_col: target.col || '', p_item: target.item || '', p_label: target.label || '', p_by: me || '' })
        if (done === null) return // call() has already said why
      }
      say(files.length > 1 ? 'Foto caricate' : 'Foto caricata'); load()
    },
    async caption(id, cap) { setPhotos((ps) => ps.map((p) => p.id === id ? { ...p, cap } : p)); return call('set_photo_cap', { p_id: id, p_cap: cap }, 'Salvato') },
    async delPhoto(id) {
      if (!navigator.onLine || outbox.get().length) { say('Per eliminare una foto serve la rete, e prima vanno inviate le modifiche in attesa'); return }
      const { data: path, error } = await saving(() => sb.rpc('del_photo', { k, p_id: id }))
      if (error) { say('Foto non eliminata: ' + error.message); return }
      ping()
      if (typeof path === 'string') await sb.storage.from('photos').remove([path])
      setPhotos((ps) => ps.filter((p) => p.id !== id)); say('Foto eliminata')
    },
    reload: () => load(),
  }), [k, me, items, votes, load, say, flush])

  const byCol = useMemo(() => {
    const m = {}
    for (const x of items) (m[x.col] ||= []).push({ id: x.id, o: x.o, ...x.data })
    for (const c in m) m[c].sort((a, b) => a.o - b.o)
    return m
  }, [items])
  const info = byCol.trip?.find((x) => x.id === 'info') || {}
  const members = String(info.members || '').split('\n').map((s) => s.trim()).filter(Boolean)
  const rate = +info.rate || 145

  // A name typed at the gate joins the participants once (not at every load, so renaming or removing someone sticks).
  // The database puts it in place of the first placeholder ("Amico 2"...), or recognises a name already there.
  useEffect(() => {
    if (status !== 'ready' || !join || !k) return
    let alive = true
    sb.rpc('join_member', { k, p_name: join }).then(({ data, error }) => {
      if (!alive || (error && isNet(error))) return // no network: try again next time
      if (error) say('Nome non aggiunto ai partecipanti: ' + error.message)
      else { if (data && data !== me) api.setMe(data); ping(); load()
        const n = daysTo(info.start); say('Ciao ' + (data || join) + (n > 1 ? `, mancano ${n} giorni` : n === 1 ? ', si parte domani' : '')) }
      LS.set('isl-join', null); setJoin('')
    })
    return () => { alive = false }
  }, [status, join, k]) // eslint-disable-line

  return <Ctx.Provider value={{ status, offline, pending, syncedAt, k, me, byCol, info, members, rate, votes, photos, toast, say, ...api }}>{children}</Ctx.Provider>
}
