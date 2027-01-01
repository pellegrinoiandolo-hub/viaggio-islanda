import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AddButton } from '../../app/AddButton'
import { Form } from '../../app/Form'
import { Gallery } from '../../app/Gallery'
import { Linkify } from '../../app/Linkify'
import { Rows } from '../../app/Rows'
import { inEur } from '../../core/costs'
import { kv } from '../../core/kv'
import { shared } from '../../core/photos'
import { plan } from '../../core/plan'
import { useTrip } from '../../core/store'
import type { Item } from '../../core/types'
import { eur, fdate, lines, str, today, upper } from '../../core/util'
import { Button } from '../../ui/Button'
import { PhotoButton } from '../../ui/PhotoButton'
import { costs } from '../costs/index'
import { diary } from './index'
import './diary.css'

/* Un giorno alla volta: foto, note di ognuno e spese. `?scrivi` mette subito il cursore nella nota. */
export function Diary() {
  const t = useTrip(), [q] = useSearchParams(), days = plan(t.col('days'), []), [text, setText] = useState(''), [edit, setEdit] = useState(''), box = useRef<HTMLTextAreaElement>(null)
  const d = days[Number(q.get('g')) - 1] ?? days.find((x) => x.date === today()) ?? days[0], all = t.col('diary'), lost = all.filter((n) => !days.some((x) => x.id === n.day))
  // la nota non ancora salvata resta da parte, anche se si cambia pagina o il telefono chiude il sito
  const draft = 'bozza:' + t.trip.id, type = (v: string) => { setText(v); kv.set(draft, v || null) }
  useEffect(() => { let on = true; kv.get<string>(draft).then((v) => { if (on && v) setText((now) => now || v) }); return () => { on = false } }, [draft])
  const write = q.has('scrivi')
  useEffect(() => { if (write) box.current?.focus() }, [write])
  const spent = d?.date ? t.col('costs').filter((c) => c.date === d.date) : [], tot = spent.reduce((a, c) => a + (inEur(c, t.trip) ?? 0), 0)
  const save = async () => { if (await t.add('diary', { day: d!.id, text: text.trim(), by: t.me })) { setText((now) => (now === text ? '' : now)); if (box.current?.value === text) kv.set(draft, null) } }
  const note = (n: Item) => <li key={n.id}>{lines(n.text).map((x, i) => <p key={i}><Linkify text={x} /></p>)}
    <p className="mu">{str(n.by) || 'Senza firma'} <Button aria-label={'Modifica la nota di ' + (str(n.by) || 'nessuno')} onClick={() => setEdit(n.id)}>Modifica</Button></p></li>
  return <div className="body diary"><h1>Diario</h1>
    {!d ? <p className="mu">Prima servono i giorni del viaggio: si aggiungono in Viaggio.</p> : <>
      <div className="picks" role="group" aria-label="Giorni">{days.map((x) => <Link key={x.id} replace to={'?g=' + x.n} aria-label={'Giorno ' + x.n} aria-current={x === d ? 'true' : undefined} style={x === d ? { background: x.color, color: '#fff' } : undefined}>{x.n}</Link>)}</div>
      <div><h2>{str(d.title) || 'Giorno ' + d.n}</h2><p className="mu">{upper(fdate(d.date))}</p></div>
      <section aria-label="Note del giorno"><ul className="notes">{all.filter((n) => n.day === d.id).map(note)}</ul>
        <label className="field"><span>Nuova nota</span><textarea ref={box} value={text} onChange={(e) => type(e.target.value)} placeholder="Com'è andata?" /></label>
        <Button kind="main" disabled={!text.trim()} onClick={save}>Salva la nota</Button></section>
      <section aria-label="Foto del giorno"><h2>Foto</h2><Gallery photos={shared(t.photos).filter((p) => (p.col === 'days' && p.item === d.id) || (d.date && p.day === d.date))} />
        <PhotoButton label="Aggiungi foto" target={{ col: 'days', item: d.id, label: str(d.title) || 'Giorno ' + d.n }} /></section>
      <section aria-label="Spese del giorno"><h2>Spese{tot > 0 && ', ' + eur(tot)}</h2>{spent.length > 0 && <Rows s={costs} list={spent} />}
        {d.date ? <AddButton s={costs} with={{ date: d.date }} /> : <p className="mu">Scrivi la data di questo giorno per vederne le spese.</p>}</section></>}
    {lost.length > 0 && <section aria-label="Note senza giorno"><h2>Note senza giorno</h2><ul className="notes">{lost.map(note)}</ul></section>}
    {edit && <Form s={diary} id={edit} onClose={() => setEdit('')} />}
  </div>
}
