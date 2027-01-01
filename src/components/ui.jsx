import { useEffect, useRef, useState } from 'react'
import { useTrip, photoUrl } from '../lib/store.jsx'
import { imgSrc, lines, safeUrl } from '../lib/util.js'
import { scene } from '../lib/scene.js'

/* Dialogs: focus moves in, stays in while open and goes back on close; Escape closes only the one on top. */
const open = []
function useDialog(onClose) {
  const ref = useRef(null), close = useRef(onClose), going = useRef(0)
  useEffect(() => { close.current = onClose })
  const leave = () => { if (going.current) return; ref.current.closest('.sheet-bg, .lightbox').classList.add('out'); going.current = setTimeout(() => close.current(), 160) } // same time as .out in styles.css
  useEffect(() => {
    const el = ref.current, before = document.activeElement
    open.push(el); document.body.classList.add('noscroll'); el.focus({ preventScroll: true })
    const k = (e) => {
      if (open[open.length - 1] !== el) return
      if (e.key === 'Escape') { document.activeElement?.blur?.(); leave() } // blur first: it saves the field being typed in
      if (e.key !== 'Tab') return
      const f = [...el.querySelectorAll('a[href], button:not(:disabled), input:not([hidden]), select, textarea')], a = document.activeElement
      if (!f.length) return
      if (!el.contains(a) || a === (e.shiftKey ? f[0] : f[f.length - 1]) || (e.shiftKey && a === el)) { e.preventDefault(); (e.shiftKey ? f[f.length - 1] : f[0]).focus() }
    }
    addEventListener('keydown', k)
    return () => { clearTimeout(going.current); going.current = 0; removeEventListener('keydown', k); open.splice(open.indexOf(el), 1); if (!open.length) document.body.classList.remove('noscroll'); before?.isConnected && before.focus({ preventScroll: true }) }
  }, []) // eslint-disable-line
  return [ref, leave]
}

export function Linkify({ text }) {
  const parts = String(text ?? '').split(/(https:\/\/[^\s]*[^\s.,;:!?)\]])/g) // punctuation after a link is not part of it
  return parts.map((p, i) => i % 2
    ? <a key={i} href={p} target="_blank" rel="noopener noreferrer">{p.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '')}</a>
    : <span key={i}>{p}</span>)
}

export const Chip = ({ k, v }) => (v || v === 0) ? <span className="chip">{k && <b>{k}</b>} {v}</span> : null
export const Ext = ({ href, children }) => safeUrl(href) ? <a className="ext" href={href} target="_blank" rel="noopener noreferrer">{children}</a> : null

/* Cover: user photo > bundled photo > illustration */
export function Cover({ photos = [], img, credit, sceneKind, seed, title, big, onOpen, children }) {
  const p = photos[0], src = p ? photoUrl(p.path) : imgSrc(img)
  const svg = !src && sceneKind ? scene(sceneKind, seed || title || 'x') : ''
  if (!src && !svg) return children ? <div className="cover cover-empty">{children}</div> : null
  return (
    <div className={'cover' + (big ? ' cover-big' : '') + (p ? ' zoom' : '')} onClick={p ? onOpen : undefined}>
      {svg && <div className="svg" dangerouslySetInnerHTML={{ __html: svg }} />}
      {src && <img src={src} alt={p?.cap || title || ''} loading="lazy" />}
      {!p && src && safeUrl(credit) && <a className="credit" href={credit} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>Foto: Wikimedia Commons</a>}
      {p && <button className="cover-open" aria-label="Apri le foto" />}{/* its click reaches the div; a title inside the cover stays a title */}
      {photos.length > 1 && <span className="count">{photos.length} foto</span>}
      {children}
    </div>
  )
}

export function PhotoButton({ target, label = 'Aggiungi foto', className = 'btn-quiet' }) {
  const { upload } = useTrip(), ref = useRef()
  return <>
    <button type="button" className={className} onClick={() => ref.current.click()}>{label}</button>
    <input ref={ref} type="file" accept="image/*" multiple hidden onChange={(e) => { const fs = [...e.target.files]; e.target.value = ''; fs.length && upload(fs, target) }} />
  </>
}

export function Lightbox({ list, index, onClose }) {
  const [i, setI] = useState(index), [ref, leave] = useDialog(onClose)
  useEffect(() => {
    const k = (e) => { if (e.key === 'ArrowRight') setI((x) => (x + 1) % list.length); if (e.key === 'ArrowLeft') setI((x) => (x - 1 + list.length) % list.length) }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [list.length])
  useEffect(() => { if (!list[i]) onClose() }) // the photo was deleted by someone else
  const p = list[i] || {}
  return (
    <div ref={ref} tabIndex={-1} className="lightbox" role="dialog" aria-modal="true" aria-label="Foto" onClick={(e) => e.target === e.currentTarget && leave()}>
      {p.path && <img src={photoUrl(p.path)} alt={p.cap || p.label || 'Foto'} />}
      <p>{[p.cap, p.label, p.by].filter(Boolean).join(' – ')}{list.length > 1 && ` (${i + 1} di ${list.length})`}</p>
      <div className="lb-nav">
        {list.length > 1 && <button onClick={() => setI((i - 1 + list.length) % list.length)} aria-label="Foto precedente">‹</button>}
        <button onClick={leave}>Chiudi</button>
        {list.length > 1 && <button onClick={() => setI((i + 1) % list.length)} aria-label="Foto successiva">›</button>}
      </div>
    </div>
  )
}

/* Editing form in a sheet. Saves each field on change. */
export function Field({ f, value, onSave, members }) {
  const [k, label, t, opt] = f
  const [v, setV] = useState(value ?? '')
  useEffect(() => setV(value ?? ''), [value])
  const commit = (nv) => { const out = t === 'num' ? (nv === '' ? null : +nv) : nv; if (out !== (value ?? (t === 'num' ? null : ''))) onSave(k, out) }
  if (t === 'memset') {
    const on = lines(value)
    const flip = (m) => { const n = on.includes(m) ? on.filter((x) => x !== m) : [...on, m]; onSave(k, members.filter((x) => n.includes(x)).join('\n')) }
    return <fieldset className="fld fld-w fld-set"><legend>{label}</legend><div className="who">
      {members.map((m) => <button type="button" key={m} className={'pill' + (on.includes(m) ? ' on' : '')} aria-pressed={on.includes(m)} onClick={() => flip(m)}>{m}</button>)}
    </div></fieldset>
  }
  if (t === 'chk') return <label className="fld fld-chk"><input type="checkbox" checked={!!value} onChange={(e) => onSave(k, e.target.checked)} /><span>{label}</span></label>
  let input
  if (t === 'area') input = <textarea rows={5} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => commit(v)} />
  else if (t === 'sel' || t === 'mem' || t === 'memall') {
    let os = t === 'sel' ? [...opt] : ['', ...(t === 'memall' ? ['Tutti'] : []), ...members]
    if (!os.includes(v)) os = [v, ...os] // empty shows as '—' instead of pretending the first option is chosen
    input = <select value={v} onChange={(e) => { setV(e.target.value); commit(e.target.value) }}>{os.map((o) => <option key={o} value={o}>{o || '—'}</option>)}</select>
  } else input = <input type={t === 'num' ? 'number' : t === 'date' ? 'date' : t === 'url' ? 'url' : 'text'} inputMode={t === 'num' ? 'decimal' : undefined} step={t === 'num' ? 'any' : undefined}
    value={v} onChange={(e) => { setV(e.target.value); if (t === 'date') commit(e.target.value) }} onBlur={() => t !== 'date' && commit(v)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
  return <label className={'fld' + (opt === 'w' || t === 'area' ? ' fld-w' : '')}><span>{label}</span>{input}</label>
}

export function Sheet({ title, onClose, children, actions }) {
  const [ref, leave] = useDialog(onClose)
  return (
    <div className="sheet-bg" onClick={(e) => e.target === e.currentTarget && leave()}>
      <div ref={ref} tabIndex={-1} className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <header><h2>{title}</h2><button className="btn" onClick={leave}>Fatto</button></header>
        <div className="sheet-body">{children}</div>
        {actions && <footer>{actions}</footer>}
      </div>
    </div>
  )
}

export function Confirm({ label, onYes, className = 'btn-quiet danger' }) {
  const [arm, setArm] = useState(false)
  useEffect(() => { if (!arm) return; const t = setTimeout(() => setArm(false), 3500); return () => clearTimeout(t) }, [arm])
  return <button type="button" className={className + (arm ? ' armed' : '')} onClick={() => arm ? onYes() : setArm(true)}>{arm ? 'Tocca di nuovo per confermare' : label}</button>
}

export function Toast() { const { toast, say } = useTrip(); return <div className={'toast' + (toast ? ' on' : '')} role="status" aria-live="polite">{toast?.t}{toast?.undo && <button onClick={() => { say('Ripristino…'); toast.undo() }}>Annulla</button>}</div> }
