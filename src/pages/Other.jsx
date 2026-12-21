import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTrip, photoUrl } from '../lib/store.jsx'
import { INFO } from '../lib/schema.js'
import { Confirm, Field, Lightbox, PhotoButton } from '../components/ui.jsx'
import { fdate } from '../lib/util.js'
import { NAV } from '../App.jsx'

export function Photos() {
  const t = useTrip(), [lb, setLb] = useState(null), [q, setQ] = useState('')
  const list = t.photos.filter((p) => !q || JSON.stringify(p).toLowerCase().includes(q.toLowerCase()))
  return <section className="page">
    <header className="page-head"><div><h1>Foto</h1><p className="lede">Le foto del gruppo, dalle più recenti. Quelle aggiunte da un luogo, un giorno o un'escursione diventano anche la copertina della scheda.</p></div>
      <PhotoButton className="btn" label="Carica foto" /></header>
    <div className="filters"><input type="search" placeholder="Cerca nelle foto" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cerca" /></div>
    <div className="gallery">{list.map((p, i) => <figure key={p.id} className="tile">
      <img src={photoUrl(p.path)} alt={p.cap || p.label || 'Foto'} loading="lazy" onClick={() => setLb(i)} />
      <figcaption>
        <input defaultValue={p.cap} placeholder="Scrivi una didascalia" aria-label="Didascalia" onBlur={(e) => e.target.value !== (p.cap || '') && t.caption(p.id, e.target.value)} />
        <span className="note">{[p.label, p.by, fdate(p.day, { day: 'numeric', month: 'short' })].filter(Boolean).join(', ')}</span>
        <Confirm label="Elimina" onYes={() => t.delPhoto(p.id)} />
      </figcaption></figure>)}
      {!list.length && <div className="empty">Nessuna foto ancora. Caricane una: viene ridotta da sola per occupare poco spazio.</div>}</div>
    {lb != null && <Lightbox list={list} index={lb} onClose={() => setLb(null)} />}
  </section>
}

export function Settings() {
  const t = useTrip()
  return <section className="page narrow">
    <header className="page-head"><div><h1>Impostazioni</h1><p className="lede">I dati del viaggio valgono per tutti. "Chi sei" resta solo su questo dispositivo.</p></div></header>
    <div className="panel"><h2 className="panel-title">Chi sei</h2>
      <div className="who">{t.members.map((m) => <button key={m} className={'pill' + (t.me === m ? ' on' : '')} aria-pressed={t.me === m} onClick={() => t.setMe(m)}>{m}</button>)}</div>
      <p className="note">Serve per i voti, le spese e le foto. Per aggiungere qualcuno, scrivi il nome tra i partecipanti qui sotto.</p></div>
    <div className="panel"><h2 className="panel-title">Il viaggio</h2>
      <div className="form">{INFO.map((f) => <Field key={f[0]} f={f} value={t.info[f[0]]} members={t.members} onSave={(k, v) => t.put('trip', 'info', { [k]: v })} />)}</div></div>
    <div className="panel"><h2 className="panel-title">Accesso</h2><p>Per entrare servono il link del sito e il codice di gruppo. Su questo dispositivo sei già dentro.</p>
      <Confirm className="btn-quiet" label="Esci da questo dispositivo" onYes={t.lock} /></div>
  </section>
}

export function More() {
  return <section className="page narrow"><header className="page-head"><div><h1>Altro</h1></div></header>
    <nav className="more">{NAV.filter((n) => !n.tab).map((n) => <Link key={n.to} to={n.to}><b>{n.label}</b><span>{n.hint}</span></Link>)}</nav></section>
}

export function Gate() {
  const t = useTrip(), [code, setCode] = useState(''), [name, setName] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  async function go(e) {
    e.preventDefault(); setBusy(true); setErr('')
    const ok = await t.unlock(code, name.trim()); setBusy(false)
    if (ok === null) setErr('Non riesco a collegarmi. Controlla la connessione e riprova.')
    else if (!ok) setErr('Codice non valido. Controlla di averlo scritto come te l\'hanno mandato, trattino compreso.')
  }
  return <div className="gate">
    <img src="/img/p11.jpg" alt="" className="gate-bg" />
    <form className="gate-card" onSubmit={go}>
      <h1>Islanda 2027</h1>
      <p>Il piano del viaggio e la guida da usare sul posto. Per entrare scrivi il codice del gruppo.</p>
      <label className="fld"><span>Codice del gruppo</span><input autoFocus autoCapitalize="none" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} placeholder="parola-1234" /></label>
      <label className="fld"><span>Il tuo nome</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Come ti chiamano gli altri" /></label>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn" disabled={busy || !code.trim()}>{busy ? 'Controllo…' : 'Entra'}</button>
    </form>
  </div>
}
