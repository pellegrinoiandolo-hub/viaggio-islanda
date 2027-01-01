import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTrip, photoUrl } from '../lib/store.jsx'
import { INFO } from '../lib/schema.js'
import { Confirm, Field, Lightbox, PhotoButton } from '../components/ui.jsx'
import { fdate } from '../lib/util.js'
import { GROUPS } from '../App.jsx'

export function Photos() {
  const t = useTrip(), [lb, setLb] = useState(null), [q, setQ] = useState('')
  const list = t.photos.filter((p) => p.col !== 'costs' && (!q || JSON.stringify(p).toLowerCase().includes(q.toLowerCase())))
  return <section className="page">
    <header className="page-head"><div><h1>Foto</h1><p className="lede">Le foto del gruppo, dalle più recenti. Quelle aggiunte da un luogo, un giorno o un'escursione diventano anche la copertina della scheda.</p></div>
      <PhotoButton className="btn" label="Carica foto" /></header>
    <div className="filters"><input type="search" placeholder="Cerca nelle foto" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cerca" /></div>
    <div className="gallery">{list.map((p, i) => <figure key={p.id} className="tile">
      <button type="button" onClick={() => setLb(i)} aria-label={'Apri la foto ' + (p.cap || p.label || i + 1)}><img src={photoUrl(p.path)} alt="" loading="lazy" /></button>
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
      <p className="note">Serve per i voti, le spese e le foto. Chi entra scrivendo il proprio nome prende il posto di un "Amico" ancora libero; si può anche scrivere a mano tra i partecipanti qui sotto.</p></div>
    <div className="panel"><h2 className="panel-title">Il viaggio</h2>
      <div className="form">{INFO.map((f) => <Field key={f[0]} f={f} value={t.info[f[0]]} members={t.members} onSave={(k, v) => t.put('trip', 'info', { [k]: v })} />)}</div></div>
    <Install />
    <div className="panel"><h2 className="panel-title">Accesso</h2><p>Per entrare servono il link del sito e il codice di gruppo. Su questo dispositivo sei già dentro.</p>
      {t.pending > 0 && <p className="note">{t.pending === 1 ? 'C\'è 1 modifica' : 'Ci sono ' + t.pending + ' modifiche'} non ancora inviate: per uscire serve la rete.</p>}
      <Confirm className="btn-quiet" label="Esci da questo dispositivo" onYes={t.lock} /></div>
  </section>
}

/* "Add to Home screen": a button where the browser offers it (Android, desktop Chrome), instructions on iPhone. */
function Install() {
  const [ev, setEv] = useState(() => window.__installEvent || null), [done, setDone] = useState(() => matchMedia('(display-mode: standalone)').matches || navigator.standalone)
  useEffect(() => {
    const on = (e) => { e.preventDefault(); window.__installEvent = e; setEv(e) }, ok = () => setDone(true)
    addEventListener('beforeinstallprompt', on); addEventListener('appinstalled', ok)
    return () => { removeEventListener('beforeinstallprompt', on); removeEventListener('appinstalled', ok) }
  }, [])
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  return <div className="panel"><h2 className="panel-title">App sul telefono</h2>
    {done ? <p>Stai già usando l'app installata.</p> : <>
      <p>Con l'icona nella schermata Home il sito si apre come un'app e funziona anche senza rete: piano, guida, contatti e foto già viste restano consultabili, e le modifiche partono appena torna il segnale.</p>
      {ev ? <button className="btn" onClick={async () => { ev.prompt(); const r = await ev.userChoice; if (r.outcome === 'accepted') setDone(true); window.__installEvent = null; setEv(null) }}>Installa l'app</button>
        : ios ? <p className="note">Su iPhone: apri il sito in Safari, tocca il pulsante Condividi e poi "Aggiungi alla schermata Home".</p>
        : <p className="note">Dal menu del browser scegli "Installa app" o "Aggiungi alla schermata Home".</p>}
    </>}
    <p className="note">Prima di partire aprite una volta tutte le pagine e la mappa con il wifi: le immagini e la mappa viste restano sul telefono.</p>
  </div>
}

export function More() {
  return <section className="page narrow"><header className="page-head"><div><h1>Altro</h1></div></header>
    <nav aria-label="Altre sezioni">{GROUPS.map(([g, xs]) => [g, xs.filter((n) => !n.tab)]).filter(([, xs]) => xs.length).map(([g, xs]) => <div key={g} className="more-group">{g && <h2>{g}</h2>}
      <div className="more">{xs.map((n) => <Link key={n.to} to={n.to}><b>{n.label}</b><span>{n.hint}</span></Link>)}</div></div>)}</nav></section>
}

export function Gate() {
  const t = useTrip(), [code, setCode] = useState(''), [name, setName] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  async function go(e) {
    e.preventDefault(); setBusy(true); setErr('')
    const ok = await t.unlock(code, name.trim()); setBusy(false)
    if (ok === null) setErr('Non riesco a collegarmi. Controlla la connessione e riprova.')
    else if (!ok) setErr('Codice non valido. Controlla di averlo scritto come te l\'hanno mandato, trattino compreso.')
  }
  return <main className="gate">
    <img src="/img/p11.jpg" alt="" className="gate-bg" />
    <form className="gate-card" onSubmit={go}>
      <h1>Islanda 2027</h1>
      <p>Il piano del viaggio e la guida da usare sul posto. Per entrare scrivi il codice del gruppo.</p>
      <label className="fld"><span>Codice del gruppo</span><input autoFocus autoCapitalize="none" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} placeholder="parola-1234" /></label>
      <label className="fld"><span>Il tuo nome</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Come ti chiamano gli altri" /></label>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn" disabled={busy || !code.trim()}>{busy ? 'Controllo…' : 'Entra'}</button>
    </form>
  </main>
}
