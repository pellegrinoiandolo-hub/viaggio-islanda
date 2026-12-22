import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { photoUrl, useTrip } from '../lib/store.jsx'
import { Editor } from '../components/Card.jsx'
import { Lightbox, Linkify, PhotoButton } from '../components/ui.jsx'
import { inEur } from '../lib/costs.js'
import { eur, fdate, isk, lines, today } from '../lib/util.js'

/* Photos of a day: those added from the day, plus those uploaded on that date (receipts excluded). */
const dayPhotos = (d, photos) => photos.filter((p) => p.col !== 'costs' && ((p.col === 'days' && p.item === d.id) || (d.date && p.day === d.date)))

function Day({ d, i, t, onEdit }) {
  const ph = dayPhotos(d, t.photos), notes = (t.byCol.diary || []).filter((n) => n.day === d.id)
  const costs = d.date ? (t.byCol.costs || []).filter((c) => c.date === d.date) : []
  const tot = costs.reduce((a, c) => a + inEur(c, t.rate), 0)
  const [lb, setLb] = useState(null), [txt, setTxt] = useState('')
  async function addNote(e) {
    e.preventDefault(); if (!txt.trim()) return
    if (await t.add('diary', { day: d.id, text: txt.trim(), by: t.me || '' })) setTxt('') // not saved: keep what was written
  }
  async function addCost() { onEdit('costs', await t.add('costs', { cur: 'EUR', date: d.date, payer: t.me || '' })) }
  return <article id={'g-' + d.id} className={'panel diary' + (d.date === today() ? ' hit' : '')}>
    <p className="kicker">Giorno {i + 1}{d.date && ', ' + fdate(d.date, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    <h2 className="title">{d.title || 'Senza titolo'}</h2>

    {ph.length > 0 && <div className="diary-photos">{ph.map((p, j) => <button key={p.id} onClick={() => setLb(j)} aria-label={'Apri la foto ' + (p.cap || j + 1)}><img src={photoUrl(p.path)} alt="" loading="lazy" /></button>)}</div>}
    <PhotoButton target={{ col: 'days', item: d.id, label: d.title || 'Giorno ' + (i + 1) }} label={ph.length ? 'Aggiungi foto' : 'Aggiungi le foto del giorno'} />

    <h3 className="diary-h">Note</h3>
    {notes.map((n) => <div key={n.id} className="diary-note">
      {lines(n.text).map((s, j) => <p key={j}><Linkify text={s} /></p>)}
      <p className="note">{n.by || 'Anonimo'} <button className="link-btn" onClick={() => onEdit('diary', n.id)}>Modifica</button></p>
    </div>)}
    <form className="diary-add" onSubmit={addNote}>
      <textarea rows={3} value={txt} onChange={(e) => setTxt(e.target.value)} placeholder={notes.length ? 'Aggiungi qualcosa' : 'Com\'è andata? Cosa vi siete detti, cosa non dimenticare'} aria-label="Nuova nota" />
      <button className="btn-quiet" disabled={!txt.trim()}>Salva la nota{t.me ? ' come ' + t.me : ''}</button>
    </form>

    <h3 className="diary-h">Spese del giorno{costs.length > 0 && <span> {eur(tot)}</span>}</h3>
    {costs.map((c) => <p key={c.id} className="diary-cost"><button className="link-btn" onClick={() => onEdit('costs', c.id)}>{c.desc || 'Spesa'}</button>
      <span className="note">{c.payer || '?'}</span><b>{c.cur === 'ISK' ? isk(c.amount) : eur(c.amount)}</b></p>)}
    {d.date ? <button className="btn-quiet" onClick={addCost}>Aggiungi una spesa di questo giorno</button> : <p className="note">Mettete una data al giorno per collegare le spese.</p>}
    {lb != null && <Lightbox list={ph} index={lb} onClose={() => setLb(null)} />}
  </article>
}

export default function Diary() {
  const t = useTrip(), loc = useLocation(), days = t.byCol.days || []
  const [ed, setEd] = useState(null) // [col, id] being edited
  useEffect(() => {
    const id = decodeURIComponent(loc.hash.slice(1)) || (days.find((d) => d.date === today()) ? 'g-' + days.find((d) => d.date === today()).id : '')
    if (id) setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 150)
  }, [loc.hash]) // eslint-disable-line
  const item = ed && (t.byCol[ed[0]] || []).find((x) => x.id === ed[1])
  return <section className="page narrow">
    <header className="page-head"><div><h1>Diario</h1><p className="lede">Un giorno per pagina: le foto, le note di ognuno e quanto avete speso. Le foto caricate durante un giorno del viaggio compaiono qui da sole.</p></div></header>
    <div className="diary-list">{days.map((d, i) => <Day key={d.id} d={d} i={i} t={t} onEdit={(c, id) => setEd([c, id])} />)}
      {!days.length && <div className="empty">Prima aggiungete i giorni in <Link to="/itinerario">Itinerario</Link>.</div>}</div>
    {item && <Editor col={ed[0]} d={item} onClose={() => setEd(null)} />}
  </section>
}
