import { useEffect, useRef } from 'react'
import { useTrip } from '../core/store'
import type { Item, Section } from '../core/types'
import { dayNum, str } from '../core/util'
import { Button, Confirm } from '../ui/Button'
import { Field } from '../ui/Field'
import { Sheet, useLeave } from '../ui/Sheet'

type Props = { s: Section; id: string; fresh?: boolean; onClose(): void; onGone?(): void }
/* Modulo di una voce. `fresh`: appena creata; chiusa senza scrivere niente, sparisce. `onGone`: dopo averla eliminata. */
export function Form({ s, id, fresh, onClose, onGone }: Props) {
  const t = useTrip(), i = t.col(s.id).find((x) => x.id === id), cut = useRef(false)
  const close = () => {
    if (fresh && i && !s.fields.some((f) => i[f.k] !== false && str(i[f.k]))) t.del(s.id, id, true)
    if (cut.current) t.del(s.id, id) // solo adesso: prima, la pagina sotto sparirebbe insieme al modulo
    onClose(); if (cut.current) onGone?.()
  }
  return <Sheet title={fresh ? 'Aggiungi ' + (s.one || 'voce') : (i && s.label(i)) || 'Modifica'} onClose={close}>
    {i && <Body s={s} i={i} fresh={fresh} onCut={() => { cut.current = true }} />}
  </Sheet>
}
function Body({ s, i, fresh, onCut }: { s: Section; i: Item; fresh?: boolean; onCut(): void }) {
  const t = useTrip(), leave = useLeave(), here = useRef(true), all = t.col(s.id)
  useEffect(() => { here.current = all.some((x) => x.id === i.id) })
  // dove l'elenco è diviso per giorno, ci si sposta tra le voci dello stesso giorno
  const list = s.fields.some((f) => f.k === 'day') ? all.filter((x) => dayNum(x.day) === dayNum(i.day)) : all
  return <div className="sheet-form">
    <div className="form">{s.fields.map((f) => <Field key={f.k} f={f} value={i[f.k]} onSave={(v) => { if (here.current) t.put(s.id, i.id, { [f.k]: v }) }} />)}</div>
    {!fresh && <div className="row">
      <Button disabled={list[0]?.id === i.id} onClick={() => t.move(s.id, list, i.id, -1)}>Sposta prima</Button><Button disabled={list.at(-1)?.id === i.id} onClick={() => t.move(s.id, list, i.id, 1)}>Sposta dopo</Button>
      <Confirm label="Elimina" sure="Tocca di nuovo per eliminare" onYes={() => { onCut(); leave() }} /></div>}
  </div>
}
