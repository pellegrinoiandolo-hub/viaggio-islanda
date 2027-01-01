import { Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { openTrip, refresh, useStore, useTrip } from '../core/store'
import { str } from '../core/util'
import { Button } from '../ui/Button'
import { Toast } from '../ui/Toast'
import { Gate } from './Gate'
import { ItemPage } from './ItemPage'
import { List } from './List'
import { Missing } from './Missing'
import { pathOf, SPACES } from './spaces'
import { Shell } from './Shell'
import { TripList } from './TripMenu'
import { useSections } from './useSections'

const FIRST = 'islanda-2027' // gli indirizzi del sito 1.x parlavano solo di questo viaggio
const OLD: Record<string, string> = { itinerario: 'viaggio', varianti: 'varianti', mappa: 'mappa', luoghi: 'luoghi', escursioni: 'escursioni',
  alloggi: 'alloggi', prenotazioni: 'prenotazioni', bagaglio: 'bagaglio', acquisti: 'acquisti', pronti: 'pronti', impostazioni: 'oggi', altro: 'oggi',
  spese: 'spese', idee: 'idee', diario: 'diario', foto: 'foto', guida: 'consigli', contatti: 'contatti', aurora: 'aurora', strade: 'strade' }
const PAGES = /^(viaggio|oggi|mappa)$/ // qui il # del sito 1.x non era una voce

function Trip() {
  const { trip: id = '' } = useParams(), { hash, search } = useLocation(), s = useStore(), old = Object.hasOwn(OLD, id) ? OLD[id] : undefined
  useEffect(() => { if (old == null) openTrip(id) }, [id, old])
  if (old != null) return <Navigate replace to={`/${FIRST}/${old}${hash && !PAGES.test(old) ? '/' + hash.slice(1) : ''}${search}`} />
  if (s.trip !== id) return null
  if (s.missing) return <main className="page"><Missing what="questo viaggio" to="/" back="Tutti i viaggi" /></main>
  if (!s.box) return s.offline ? <Stuck /> : <p className="wait" role="status">Carico il viaggio…</p>
  return <Shell />
}
const Lost = () => { const { trip } = useParams(); return <Missing what="questa pagina" to={`/${trip}/oggi`} back="Vai a Oggi" /> }
/* L'elenco delle sezioni cambia da viaggio a viaggio, quindi l'indirizzo si risolve qui. */
function Page() {
  const { section = '', id } = useParams(), list = useSections(), s = list.find((x) => x.path === section), space = SPACES.find((x) => x.id === section)
  const { col, put } = useTrip(), old = col('sections').find((x) => 'x-' + x.id === section && x.archived)
  if (old) return <div className="body"><h1>Sezione archiviata</h1><p>«{str(old.title)}» è archiviata: le sue voci ci sono ancora.</p><Button kind="main" onClick={() => put('sections', old.id, { archived: false })}>Riprendi la sezione</Button></div>
  if (!s) return space ? <Navigate replace to={'../' + pathOf(list, space.id)} /> : <Lost />
  if (s.page) return id ? <Lost /> : <Suspense fallback={<p className="wait">Carico…</p>}><s.page /></Suspense>
  return id ? <ItemPage key={s.id} s={s} /> : <List key={s.id} s={s} />
}
const Stuck = () => {
  const { pending } = useStore()
  return <main className="page"><h1>Non riesco a collegarmi</h1>
    <p>Questo telefono non ha ancora una copia del viaggio. Serve la rete una prima volta.</p>
    {pending > 0 && <p><strong>{pending === 1 ? '1 modifica in attesa' : pending + ' modifiche in attesa'}</strong>: partono appena torna la rete.</p>}
    <Button kind="main" onClick={() => refresh()}>Riprova</Button></main>
}
function Home() {
  const open = useStore().trips.filter((t) => !t.archived)
  return open.length === 1 ? <Navigate replace to={'/' + open[0]!.id} /> : <main className="page"><h1>I nostri viaggi</h1><TripList /></main>
}

export function App() {
  const { status } = useStore()
  if (status === 'boot') return null
  return <BrowserRouter>
    {status === 'locked' ? <Gate /> : status === 'loading' ? <p className="wait" role="status">Carico i viaggi…</p> : status === 'error' ? <Stuck /> :
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/:trip" element={<Trip />}>
          <Route index element={<Navigate replace to="oggi" />} />
          <Route path=":section/:id?" element={<Page />} />
          <Route path="*" element={<Lost />} />
        </Route>
        <Route path="*" element={<main className="page"><Missing what="questa pagina" to="/" back="Vai all'inizio" /></main>} />
      </Routes>}
    <Toast />
  </BrowserRouter>
}
