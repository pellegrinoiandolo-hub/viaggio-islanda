import { Component, useEffect, useRef } from 'react'
import { BrowserRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { TripProvider, useTrip } from './lib/store.jsx'
import Home from './pages/Home.jsx'
import Collection from './pages/Collection.jsx'
import Diary from './pages/Diary.jsx'
import MapPage from './pages/MapPage.jsx'
import Aurora from './pages/Aurora.jsx'
import Ready from './pages/Ready.jsx'
import Roads from './pages/Roads.jsx'
import { Gate, More, Photos, Settings } from './pages/Other.jsx'
import { Toast } from './components/ui.jsx'

const I = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
  plan: 'M4 5h16M4 12h16M4 19h10',
  place: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  euro: 'M17 6a7 7 0 1 0 0 12M4 10h10M4 14h10',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
}
const Icon = ({ d }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>

export const GROUPS = [
  ['', [
    { to: '/', label: 'Oggi', tab: I.home, end: true },
  ]],
  ['Il viaggio', [
    { to: '/itinerario', label: 'Itinerario', tab: I.plan },
    { to: '/luoghi', label: 'Luoghi', tab: I.place },
    { to: '/mappa', label: 'Mappa', hint: 'Tappe, chicche, sentieri e servizi' },
    { to: '/escursioni', label: 'Escursioni', hint: 'Sentieri, distanze e voti' },
    { to: '/varianti', label: 'Varianti', hint: 'Altri itinerari e piani B' },
    { to: '/idee', label: 'Idee', hint: 'Proposte da votare' },
  ]],
  ['Da organizzare', [
    { to: '/prenotazioni', label: 'Da prenotare', hint: 'Cosa manca prima di partire' },
    { to: '/alloggi', label: 'Alloggi', hint: 'Opzioni, voti e prenotazioni' },
    { to: '/spese', label: 'Spese', tab: I.euro },
    { to: '/bagaglio', label: 'Bagaglio', hint: 'Lista comune e personale' },
    { to: '/acquisti', label: 'Da comprare', hint: 'Prima di partire, da assaggiare, ricordi' },
  ]],
  ['Sul posto', [
    { to: '/pronti', label: 'Pronti a partire', hint: 'Cosa funziona senza rete su questo telefono' },
    { to: '/strade', label: 'Strade', hint: 'Aperte, chiuse e piste F, adesso' },
    { to: '/aurora', label: 'Aurora boreale', hint: 'Buio, nuvole e attività di ogni notte' },
    { to: '/guida', label: 'Guida pratica', hint: 'Guida, soldi, meteo, sicurezza' },
    { to: '/contatti', label: 'Contatti', hint: 'Numeri utili' },
    { to: '/diario', label: 'Diario', hint: 'Foto, note e spese di ogni giorno' },
    { to: '/foto', label: 'Foto', hint: 'La galleria del gruppo' },
  ]],
  ['', [
    { to: '/impostazioni', label: 'Impostazioni', hint: 'Date, partecipanti, chi sei' },
  ]],
]
export const NAV = GROUPS.flatMap(([, xs]) => xs)
const COL_ROUTES = { itinerario: 'days', luoghi: 'places', escursioni: 'hikes', alloggi: 'stays', prenotazioni: 'tasks', spese: 'costs', bagaglio: 'pack', varianti: 'variants', acquisti: 'shop', guida: 'guide', contatti: 'contacts', idee: 'ideas' }

/* A page that breaks shows a message, not a blank screen: menu and the other pages keep working. */
class PageGuard extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    return this.state.failed ? <section className="page narrow"><h1>Qualcosa non va</h1><p>Questa pagina non si è aperta. I dati sono al sicuro.</p>
      <button className="btn" onClick={() => location.reload()}>Ricarica</button></section> : this.props.children
  }
}

function Shell() {
  const t = useTrip(), loc = useLocation()
  useEffect(() => { if (!loc.hash) window.scrollTo(0, 0) }, [loc.pathname, loc.hash])
  const first = useRef(true), name = t.info.name || 'Islanda 2027'
  useEffect(() => { const n = NAV.find((x) => x.to === loc.pathname && x.to !== '/'); document.title = (n ? n.label + ' – ' : '') + name }, [loc.pathname, name])
  useEffect(() => { // after a page change the keyboard and screen readers start from the new page
    if (first.current) { first.current = false; return }
    if (!loc.hash) document.getElementById('main')?.focus({ preventScroll: true })
  }, [loc.pathname]) // eslint-disable-line
  if (t.status === 'locked') return <Gate />
  if (t.status === 'loading') return <div className="loading">Carico il piano del viaggio…</div>
  if (t.status === 'error') return <div className="loading">Il piano non si carica. Controlla la connessione e <button className="btn-quiet" onClick={t.reload}>riprova</button></div>
  return <div className="app">
    <a className="skip" href="#main">Vai al contenuto</a>
    <aside className="side">
      <NavLink to="/" className="brand">{t.info.name || 'Islanda 2027'}</NavLink>
      <nav aria-label="Sezioni">{GROUPS.map(([g, xs], i) => <div key={i} role={g ? 'group' : undefined} aria-label={g || undefined}>{g && <p aria-hidden="true">{g}</p>}
        {xs.map((n) => <NavLink key={n.to} to={n.to} end={n.end}>{n.label}</NavLink>)}</div>)}</nav>
      {t.me && <p className="side-me">Sei {t.me}</p>}
    </aside>
    <main id="main" tabIndex={-1}>
      {(t.offline || t.pending > 0) && <p className="offline" role="status">{t.offline ? 'Senza rete. ' : 'Invio in corso. '}
        {t.syncedAt ? 'Dati aggiornati al ' + new Date(t.syncedAt).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '. ' : ''}
        {t.pending > 0 ? (t.pending === 1 ? '1 modifica in attesa di invio.' : t.pending + ' modifiche in attesa di invio.') : ''}</p>}
      <PageGuard key={loc.pathname}><Routes>
        <Route path="/" element={<Home />} />
        {Object.entries(COL_ROUTES).map(([p, c]) => <Route key={p} path={'/' + p} element={<Collection col={c} key={c} />} />)}
        <Route path="/diario" element={<Diary />} />
        <Route path="/mappa" element={<MapPage />} />
        <Route path="/pronti" element={<Ready />} />
        <Route path="/strade" element={<Roads />} />
        <Route path="/aurora" element={<Aurora />} />
        <Route path="/foto" element={<Photos />} />
        <Route path="/impostazioni" element={<Settings />} />
        <Route path="/altro" element={<More />} />
        <Route path="*" element={<Home />} />
      </Routes></PageGuard>
    </main>
    <nav className="tabs" aria-label="Sezioni principali">
      {NAV.filter((n) => n.tab).map((n) => <NavLink key={n.to} to={n.to} end={n.end}><Icon d={n.tab} /><span>{n.label}</span></NavLink>)}
      <NavLink to="/altro" className={() => (!NAV.some((n) => n.tab && (n.end ? loc.pathname === n.to : loc.pathname.startsWith(n.to))) ? 'active' : '')}><Icon d={I.more} /><span>Altro</span></NavLink>
    </nav>
    <Toast />
  </div>
}

export default function App() {
  return <TripProvider><BrowserRouter><Shell /></BrowserRouter></TripProvider>
}
