import { useState } from 'react'
import { useTrip } from '../core/store'
import type { Section } from '../core/types'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { Form } from './Form'

/* Tasto che crea una voce e apre subito il suo modulo. */
export function AddButton({ s, with: more, onAdd }: { s: Section; with?: Record<string, unknown>; onAdd?(): void }) {
  const { add, me } = useTrip(), [id, setId] = useState<string | null>(null)
  return <><Button onClick={async () => { const id = await add(s.id, { ...s.start?.(me), ...more }); if (id) onAdd?.(); setId(id) }}><Icon name="plus" /><span>Aggiungi<span className="one"> {s.one || 'voce'}</span></span></Button>
    {id && <Form s={s} id={id} fresh onClose={() => setId(null)} />}</>
}
