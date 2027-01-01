import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { lock, setMe, useStore, useTrip } from '../core/store'
import type { Trip } from '../core/types'
import { fdate, today } from '../core/util'
import { Button, Confirm } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { Sheet } from '../ui/Sheet'
import { TripForm } from './TripForm'
import { applyTheme, theme, type Theme } from '../ui/theme'

const when = (t: Trip) => (t.start && t.end ? `${fdate(t.start, { day: 'numeric', month: 'long' })} – ${fdate(t.end, { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Date da decidere')
/* Prima i viaggi che devono ancora finire, dal più vicino. */
const order = (a: Trip, b: Trip) => { const past = (t: Trip) => +!!(t.end && t.end < today()); return past(a) - past(b) || (past(a) ? -1 : 1) * (a.start || '9').localeCompare(b.start || '9') }
export function TripList({ here, onPick }: { here?: string; onPick?(): void }) {
  const trips = useStore().trips.filter((t) => !t.archived).sort(order)
  return trips.length ? <ul className="trips">{trips.map((t) => <li key={t.id}><Link to={`/${t.id}/oggi`} replace={!!onPick} onClick={onPick} aria-current={t.id === here ? 'true' : undefined}><b>{t.name}</b><span>{when(t)}</span></Link></li>)}</ul>
    : <p>Non c'è ancora nessun viaggio.</p>
}

const THEMES: [Theme, string][] = [['auto', 'Automatico'], ['light', 'Chiaro'], ['dark', 'Scuro']]
export function TripMenu({ onClose }: { onClose(): void }) {
  const { trip, me, pending } = useTrip(), [t, setT] = useState(theme), go = useNavigate()
  return <Sheet title="Viaggi e impostazioni" onClose={onClose}>
    <TripList here={trip.id} onPick={onClose} />
    <label className="field"><span>Chi sei</span>
      <select value={me} onChange={(e) => setMe(e.target.value)}>{[...new Set([me, ...trip.members])].map((m) => <option key={m} value={m}>{m || '—'}</option>)}</select></label>
    <details><summary>Dati del viaggio</summary><TripForm /></details>
    <fieldset className="field"><legend>Aspetto</legend><div className="seg">{THEMES.map(([id, label]) => <button type="button" key={id} aria-pressed={t === id} onClick={() => { applyTheme(id); setT(id) }}>{label}</button>)}</div></fieldset>
    {pending > 0
      ? <Confirm label="Esci" sure={`Esci con ${pending === 1 ? '1 modifica' : pending + ' modifiche'} da inviare`} onYes={() => { lock(); go('/', { replace: true }) }} />
      : <Button kind="bad" onClick={() => { lock(); go('/', { replace: true }) }}><Icon name="log-out" />Esci</Button>}
  </Sheet>
}
