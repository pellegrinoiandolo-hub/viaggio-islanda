import { useTrip } from '../core/store'
import type { Section } from '../core/types'
import { str } from '../core/util'
import { Button, Confirm } from '../ui/Button'
import { Field } from '../ui/Field'
import { Sheet } from '../ui/Sheet'

/* Modulo di una voce. `fresh`: appena creata; chiusa senza scrivere niente, sparisce. */
export function Form({ s, id, fresh, onClose, onGone }: { s: Section; id: string; fresh?: boolean; onClose(): void; onGone?(): void }) {
  const t = useTrip(), list = t.col(s.id), i = list.find((x) => x.id === id)
  const close = () => { if (fresh && i && !s.fields.some((f) => i[f.k] !== false && str(i[f.k]))) t.del(s.id, id, true); onClose() }
  return <Sheet title={(i && s.label(i)) || 'Nuovo ' + (s.one || 'elemento')} onClose={close}>
    {i && <div className="sheet-form">
      <div className="form">{s.fields.map((f) => <Field key={f.k} f={f} value={i[f.k]} onSave={(v) => t.put(s.id, id, { [f.k]: v })} />)}</div>
      {!fresh && <div className="row">
        <Button disabled={list[0] === i} onClick={() => t.move(s.id, list, id, -1)}>Sposta prima</Button><Button disabled={list.at(-1) === i} onClick={() => t.move(s.id, list, id, 1)}>Sposta dopo</Button>
        <Confirm label="Elimina" sure="Tocca di nuovo per eliminare" onYes={() => { t.del(s.id, id); onClose(); onGone?.() }} /></div>}
    </div>}
  </Sheet>
}
