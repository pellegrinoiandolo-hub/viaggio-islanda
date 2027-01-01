import { useState } from 'react'
import { useTrip } from '../core/store'
import type { FieldDef } from '../core/types'
import { backwards, lines, str } from '../core/util'
import { Button } from '../ui/Button'
import { Field } from '../ui/Field'
import { Icon } from '../ui/Icon'
import { Look } from './Look'

const INFO: FieldDef[] = [{ k: 'name', label: 'Nome del viaggio', type: 'text' }, { k: 'start', label: 'Partenza', type: 'date' }, { k: 'end', label: 'Rientro', type: 'date' }, { k: 'members', label: 'Partecipanti (uno per riga)', type: 'area' },
  { k: 'budget', label: 'Budget a persona €', type: 'num', min: 0 }, { k: 'currency', label: 'Valuta del posto (sigla, per esempio ISK)', type: 'text' }, { k: 'rate', label: 'Quanta ne dà 1 €', type: 'num', min: 0 },
  { k: 'flyOut', label: 'Volo di andata', type: 'text' }, { k: 'flyBack', label: 'Volo di ritorno', type: 'text' }, { k: 'car', label: 'Auto a noleggio', type: 'text' }, { k: 'sos', label: 'Numero di emergenza (vuoto = 112, quello europeo)', type: 'tel' }, { k: 'notes', label: 'Note generali', type: 'area' }]

/* I dati del viaggio, uguali per tutti. Togliere chi ha delle spese cambia i conti: prima si chiede. */
export function TripForm() {
  const { trip, col, put, say } = useTrip(), info = col('trip').find((i) => i.id === 'info'), [ask, setAsk] = useState<{ who: string[]; members: string } | null>(null), [dates, setDates] = useState<Record<string, unknown> | null>(null), [bad, setBad] = useState(false)
  const save = (k: string, v: unknown) => {
    if (k === 'name') { setBad(!v); if (!v) return say('Il viaggio deve avere un nome: resta quello di prima') }
    if (k === 'start' || k === 'end') { // le due date si salvano insieme, quando stanno bene insieme
      const next = { start: info?.start, end: info?.end, ...dates, [k]: v }
      if (backwards(next.start, next.end)) return setDates(next)
      setDates(null); return put('trip', 'info', next)
    }
    if (k === 'members') {
      const now = lines(v), who = trip.members.filter((m) => !now.includes(m) && col('costs').some((c) => str(c.payer) === m || lines(c.split).includes(m)))
      if (who.length) { setAsk({ who, members: now.join('\n') }); say(`Partecipanti non cambiati: ci sono spese di ${who.join(", ")}`); return }
      setAsk(null)
    }
    put('trip', 'info', { [k]: k === 'currency' ? String(v).toUpperCase() : v })
  }
  const archive = (archived: boolean) => { put('trip', 'info', { archived }); say(archived ? 'Viaggio archiviato' : 'Viaggio ripreso', () => put('trip', 'info', { archived: !archived })) }
  return <div className="form">{dates && <p className="wide" role="alert">Il rientro è prima della partenza: le date non sono ancora salvate.</p>}
    {bad && <p className="wide" role="alert">Il viaggio deve avere un nome: resta «{trip.name}».</p>}
    {INFO.map((f) => <Field key={f.k} f={f} value={dates && f.k in dates ? dates[f.k] : info?.[f.k]} onSave={(v) => save(f.k, v)} />)}
    {ask && <div className="wide up"><p role="alert">{ask.who.join(', ')}: ci sono spese con questo nome. Senza, resteranno fuori dai saldi finché non le correggi.</p>
      <Button onClick={() => { put('trip', 'info', { members: ask.members }); setAsk(null) }}>Togli lo stesso</Button></div>}
    <Look />
    <div className="wide"><Button onClick={() => archive(!trip.archived)}><Icon name="archive" />{trip.archived ? 'Riprendi il viaggio' : 'Archivia il viaggio'}</Button></div></div>
}
