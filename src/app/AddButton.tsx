import { useState } from 'react'
import { useTrip } from '../core/store'
import type { Section } from '../core/types'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { Form } from './Form'

/* Tasto che crea una voce e apre subito il suo modulo. */
export function AddButton({ s }: { s: Section }) {
  const { add } = useTrip(), [id, setId] = useState<string | null>(null)
  return <><Button onClick={async () => setId(await add(s.id, {}))}><Icon name="plus" />Aggiungi {s.one || 'voce'}</Button>
    {id && <Form s={s} id={id} fresh onClose={() => setId(null)} />}</>
}
