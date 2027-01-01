import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { inSpace, sections } from '../core/sections'
import { openTrip, refresh, useStore } from '../core/store'
import { Button } from '../ui/Button'
import { Toast } from '../ui/Toast'
import { Gate } from './Gate'
import { ItemPage } from './ItemPage'
import { Later } from './Later'
import { List } from './List'
import { Missing } from './Missing'
import { pathOf } from './spaces'
import { Shell } from './Shell'
import { TripList } from './TripMenu'

const FIRST = 'islanda-2027' // gli indirizzi del sito 1.x parlavano solo di questo viaggio
const OLD: Record<string, string> = { itinerario: 'viaggio', varianti: 'viaggio', mappa: 'viaggio?vista=mappa', luoghi: 'luoghi', escursioni: 'escursioni',
  alloggi: 'alloggi', prenotazioni: 'prenotazioni', bagaglio: 'bagaglio', acquisti: 'acquisti', pronti: 'prepara', impostazioni: 'oggi', altro: 'oggi',
  spese: 'gruppo', idee: 'gruppo', diario: 'gruppo', foto: 'gruppo', guida: 'guida', contatti: 'guida', aurora: 'guida', strade: 'guida' }

function Trip() {
  const { trip: id = '' } = useParams(), { hash } = useLocation(), s = useStore(), old = Object.hasOwn(OLD, id) ? OLD[id] : undefined
  useEffect(() => { if (old == null) openTrip(id) }, [id, old])
  if (old != null) return <Navigate replace to={`/${FIRST}/${old}${old === id && hash ? '/' + hash.slice(1) : ''}`} />
  if (s.trip !== id) return null
  if (s.missing) return <main className="page"><Missing what="questo viaggio" to="/" back="Tutti i viaggi" /></main>
  if (!s.box) return s.offline ? <Stuck /> : <p className="wait" role="status">Carico il viaggio…</p>
  return <Shell />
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
          {sections.map((s) => <Route key={s.id} path={s.path} element={s.page ? <s.page /> : <List s={s} />} />)}
          {sections.filter((s) => !s.page).map((s) => <Route key={s.id} path={s.path + '/:id'} element={<ItemPage s={s} />} />)}
          {(['prepara', 'gruppo', 'guida'] as const).map((p) => <Route key={p} path={p} element={inSpace(p).length ? <Navigate replace to={'../' + pathOf(p)} /> : <Later space={p} />} />)}
          <Route path="*" element={<Missing what="questa pagina" to="../oggi" back="Vai a Oggi" />} />
        </Route>
        <Route path="*" element={<main className="page"><Missing what="questa pagina" to="/" back="Vai all'inizio" /></main>} />
      </Routes>}
    <Toast />
  </BrowserRouter>
}
