import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Pick } from '../core/copy'
import { PACKS } from '../core/packs'
import { specials } from '../core/sections'
import { boxOf, createTrip, useStore } from '../core/store'
import type { Box, FieldDef } from '../core/types'
import { backwards, lines, str } from '../core/util'
import { Button } from '../ui/Button'
import { Field } from '../ui/Field'
import { CopyFrom } from './CopyFrom'

const FIELDS: FieldDef[] = [{ k: 'name', label: 'Nome del viaggio', type: 'text' }, { k: 'start', label: 'Partenza', type: 'date' }, { k: 'end', label: 'Rientro', type: 'date' }, { k: 'members', label: 'Partecipanti (uno per riga)', type: 'area' }, { k: 'sos', label: 'Numero di emergenza (vuoto = 112, quello europeo)', type: 'tel' }]
const NONE: Pick = { cols: [], made: [] }
/* Un viaggio nuovo. Niente è salvato finché non si tocca Crea. */
export function NewTrip({ onDone }: { onDone?(): void }) {
  const { trips, trip: here } = useStore(), go = useNavigate(), near = trips.find((t) => t.id === here) ?? trips.at(-1)
  const [v, setV] = useState<Record<string, string>>({ name: '', start: '', end: '', members: near?.members.join('\n') ?? '' }), [pack, setPack] = useState(''), [extra, setExtra] = useState<string[] | null>(null)
  const [from, setFrom] = useState(''), [box, setBox] = useState<Box | null>(), [pick, setPick] = useState(NONE), [bad, setBad] = useState(''), [busy, setBusy] = useState(false)
  const last = useRef('')
  const on = extra ?? PACKS[pack]?.sections ?? []
  const source = async (id: string) => { setFrom(id); setBox(undefined); setPick(NONE); last.current = id; const b = id ? await boxOf(id) : undefined; if (last.current === id) setBox(b) } // una risposta lenta può arrivare dopo un'altra scelta
  async function create() {
    const no = !v.name ? 'Scrivi il nome del viaggio.' : backwards(v.start, v.end) ? 'Il rientro è prima della partenza.' : ''
    setBad(no); if (no) return
    setBusy(true)
    const info = { ...Object.fromEntries(Object.entries({ ...v, members: lines(v.members).join('\n'), pack }).filter((x) => x[1])), ...(extra && { extra: extra.join('\n') }) }
    const id = await createTrip(info, box ? { box, pick } : undefined)
    setBusy(false)
    if (id) { go(`/${id}/oggi`, { replace: !!onDone }); onDone?.() }
  }
  return <div className="form" role="group" aria-label="Nuovo viaggio">
    {FIELDS.map((f) => <Field key={f.k} f={f} value={v[f.k]} onSave={(x) => setV((now) => ({ ...now, [f.k]: str(x) }))} />)}
    <label className="field"><span>Destinazione</span><select value={pack} onChange={(e) => { setPack(e.target.value); setExtra(null) }}><option value="">Un'altra</option>{Object.entries(PACKS).map(([id, p]) => <option key={id} value={id}>{p.title}</option>)}</select></label>
    <fieldset className="field"><legend>Sezioni speciali</legend>{specials(pack).map((s) => <label key={s.id} className="field check"><input type="checkbox" checked={on.includes(s.id)} onChange={(e) => setExtra(e.target.checked ? [...on, s.id] : on.filter((x) => x !== s.id))} /><span>{s.title}</span></label>)}</fieldset>
    {trips.length > 0 && <label className="field wide"><span>Copia da un altro viaggio</span><select value={from} onChange={(e) => source(e.target.value)}><option value="">Niente</option>{trips.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>}
    {from && <div className="wide">{box ? <CopyFrom box={box} pick={pick} onPick={setPick} /> : <p className="mu" role="status">{box === null ? 'Questo viaggio non è sul telefono: per copiarlo serve la rete.' : 'Carico il viaggio…'}</p>}</div>}
    {bad && <p className="wide" role="alert">{bad}</p>}
    <div className="wide"><Button kind="main" disabled={busy} onClick={create}>Crea il viaggio</Button></div>
  </div>
}
