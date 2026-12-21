import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { sha256, shrink, uid } from './util.js'

const URL = import.meta.env.VITE_SUPABASE_URL || 'https://osdhetytuawbqwqiraws.supabase.co'
const KEY = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_pRMkRCTGLF0j406AEkZAWQ_aEGPpUp0'
export const sb = createClient(URL, KEY, { auth: { persistSession: false } })
export const photoUrl = (path) => sb.storage.from('photos').getPublicUrl(path).data.publicUrl

const LS = { get: (k) => { try { return localStorage.getItem(k) } catch { return null } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch {} } }
export const keyFor = (code) => sha256('islanda2027|' + code.trim().toLowerCase())

const Ctx = createContext(null)
export const useTrip = () => useContext(Ctx)

export function TripProvider({ children }) {
  const [k, setK] = useState(() => LS.get('isl-k'))
  const [me, setMeState] = useState(() => LS.get('isl-me') || '')
  const [items, setItems] = useState([])
  const [votes, setVotes] = useState([])
  const [photos, setPhotos] = useState([])
  const [status, setStatus] = useState(k ? 'loading' : 'locked')
  const [join, setJoin] = useState(() => LS.get('isl-join') || '')
  const [toast, setToast] = useState('')
  const chan = useRef(null)
  const tt = useRef(0)

  const say = useCallback((t) => { setToast(t); clearTimeout(tt.current); tt.current = setTimeout(() => setToast(''), 2600) }, [])

  const load = useCallback(async (key = k) => {
    if (!key) return
    const { data, error } = await sb.rpc('get_state', { k: key })
    if (error) { if (/codice/.test(error.message)) { LS.set('isl-k', null); setK(null); setStatus('locked') } else setStatus('error'); return }
    setItems(data.items); setVotes(data.votes); setPhotos(data.photos); setStatus('ready')
  }, [k])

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
    document.addEventListener('visibilitychange', onFocus)
    const iv = setInterval(() => document.visibilityState === 'visible' && load(k), 30000)
    return () => { alive = false; document.removeEventListener('visibilitychange', onFocus); clearInterval(iv); chan.current && sb.removeChannel(chan.current); chan.current = null }
  }, [k, load])

  const ping = () => chan.current?.send({ type: 'broadcast', event: 'changed', payload: {} })
  const call = async (fn, args, ok) => {
    const { data, error } = await sb.rpc(fn, { k, ...args })
    if (error) { say('Non salvato: ' + error.message); load(); return null }
    if (ok) say(ok); ping(); return data ?? true
  }

  const api = useMemo(() => ({
    async unlock(code, name) {
      const key = await keyFor(code)
      const { data, error } = await sb.rpc('check_code', { k: key })
      if (error) return null
      if (!data) return false
      LS.set('isl-k', key); setK(key); setStatus('loading')
      if (name) { LS.set('isl-me', name); setMeState(name); LS.set('isl-join', name); setJoin(name) }
      return true
    },
    lock() { LS.set('isl-k', null); setK(null); setStatus('locked') },
    setMe(n) { LS.set('isl-me', n); setMeState(n) },
    async put(col, id, patch, o) {
      setItems((xs) => { const i = xs.findIndex((x) => x.col === col && x.id === id); const n = [...xs]
        if (i < 0) n.push({ col, id, o: o ?? 0, data: patch }); else n[i] = { ...n[i], o: o ?? n[i].o, data: { ...n[i].data, ...patch } }; return n })
      return call('put_item', { p_col: col, p_id: id, p_patch: patch, p_o: o ?? null }, 'Salvato')
    },
    async add(col, data) {
      const o = Math.max(0, ...items.filter((x) => x.col === col).map((x) => x.o)) + 1, id = uid()
      await api.put(col, id, data, o); return id
    },
    async del(col, id) { setItems((xs) => xs.filter((x) => !(x.col === col && x.id === id))); return call('del_item', { p_col: col, p_id: id }, 'Eliminato') },
    async move(col, id, dir) {
      const list = items.filter((x) => x.col === col).sort((a, b) => a.o - b.o), i = list.findIndex((x) => x.id === id), j = i + dir
      if (j < 0 || j >= list.length) return
      const a = list[i], b = list[j]
      setItems((xs) => xs.map((x) => x.col === col && x.id === a.id ? { ...x, o: b.o } : x.col === col && x.id === b.id ? { ...x, o: a.o } : x))
      await call('put_item', { p_col: col, p_id: a.id, p_patch: {}, p_o: b.o }); await call('put_item', { p_col: col, p_id: b.id, p_patch: {}, p_o: a.o })
    },
    async vote(col, item) {
      if (!me) { say('Scegli prima chi sei, in Impostazioni'); return }
      const on = !votes.some((v) => v.col === col && v.item === item && v.member === me)
      setVotes((vs) => on ? [...vs, { col, item, member: me }] : vs.filter((v) => !(v.col === col && v.item === item && v.member === me)))
      return call('set_vote', { p_col: col, p_item: item, p_member: me, p_on: on })
    },
    async upload(files, target = {}) {
      const folder = await sha256('folder|' + k)
      let n = 0
      for (const f of files) {
        say(`Caricamento ${++n} di ${files.length}…`)
        const blob = await shrink(f), path = `${folder}/${uid()}.jpg`
        const { error } = await sb.storage.from('photos').upload(path, blob, { contentType: blob.type || 'image/jpeg' })
        if (error) { say('Foto non caricata: ' + error.message); return }
        await call('add_photo', { p_path: path, p_col: target.col || '', p_item: target.item || '', p_label: target.label || '', p_by: me || '' })
      }
      say(files.length > 1 ? 'Foto caricate' : 'Foto caricata'); load()
    },
    async caption(id, cap) { setPhotos((ps) => ps.map((p) => p.id === id ? { ...p, cap } : p)); return call('set_photo_cap', { p_id: id, p_cap: cap }, 'Salvato') },
    async delPhoto(id) {
      const path = await call('del_photo', { p_id: id })
      if (path) await sb.storage.from('photos').remove([path])
      setPhotos((ps) => ps.filter((p) => p.id !== id)); say('Foto eliminata')
    },
    reload: () => load(),
  }), [k, me, items, votes, load, say])

  const byCol = useMemo(() => {
    const m = {}
    for (const x of items) (m[x.col] ||= []).push({ id: x.id, o: x.o, ...x.data })
    for (const c in m) m[c].sort((a, b) => a.o - b.o)
    return m
  }, [items])
  const info = byCol.trip?.find((x) => x.id === 'info') || {}
  const members = String(info.members || '').split('\n').map((s) => s.trim()).filter(Boolean)
  const rate = +info.rate || 145

  // A name typed at the gate joins the participants once (not at every load, so renaming or removing someone sticks)
  useEffect(() => {
    if (status !== 'ready' || !join) return
    const same = members.find((m) => m.toLowerCase() === join.toLowerCase())
    if (same) api.setMe(same); else api.put('trip', 'info', { members: [...members, join].join('\n') })
    LS.set('isl-join', null); setJoin('')
  }, [status, join]) // eslint-disable-line

  return <Ctx.Provider value={{ status, k, me, byCol, info, members, rate, votes, photos, toast, say, ...api }}>{children}</Ctx.Provider>
}
