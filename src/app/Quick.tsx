import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTrip } from '../core/store'
import type { Section } from '../core/types'
import { str, today } from '../core/util'
import { costs } from '../sections/costs/index'
import { ideas } from '../sections/ideas/index'
import { Icon } from '../ui/Icon'
import { PhotoButton } from '../ui/PhotoButton'
import { Sheet } from '../ui/Sheet'
import { Form } from './Form'

/* Il tasto +: le quattro cose che si aggiungono di fretta. Le altre hanno il loro tasto nella sezione. */
export function Quick({ onClose }: { onClose(): void }) {
  const { trip: id } = useParams(), { add, me, col } = useTrip(), [made, setMade] = useState<{ s: Section; id: string } | null>(null), [n, setN] = useState(0)
  const days = col('days'), g = days.findIndex((d) => d.date === today()), day = days[g]
  const make = (s: Section) => async () => { const id = await add(s.id, s.start?.(me) ?? {}); if (id) setMade({ s, id }) }
  if (made) return <Form s={made.s} id={made.id} fresh onClose={onClose} />
  return <Sheet title="Aggiungi" onClose={onClose}>
    <div className="quick">
      <button type="button" className="btn quiet" onClick={make(costs)}><Icon name="wallet" />Spesa</button>
      <Link className="btn quiet" replace to={`/${id}/diario?${day ? `g=${g + 1}&` : ''}scrivi`} onClick={onClose}><Icon name="pencil" />{day ? 'Nota di oggi' : 'Nota del diario'}</Link>
      <PhotoButton label="Foto" target={day && { col: 'days', item: day.id, label: str(day.title) || 'Giorno ' + (g + 1) }} onDone={setN} />
      <button type="button" className="btn quiet" onClick={make(ideas)}><Icon name="star" />Idea</button>
    </div>
    <p role="status" className="mu">{n > 0 && (n === 1 ? 'Foto aggiunta' : n + ' foto aggiunte')}</p>
  </Sheet>
}
