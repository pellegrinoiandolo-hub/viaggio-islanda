import { Link } from 'react-router-dom'
import { useTrip } from '../core/store'
import type { Item, Section } from '../core/types'
import { telOf } from '../core/util'
import { Icon } from '../ui/Icon'

/* Righe di una lista. Una voce spuntata resta al suo posto: sotto il dito non si muove niente. */
export function Rows({ s, list }: { s: Section; list: Item[] }) {
  const { put, say, vote, votes, me } = useTrip(), done = s.fields.find((f) => f.k === 'done'), phone = s.fields.find((f) => f.type === 'tel')
  const tick = (i: Item, on: boolean) => { put(s.id, i.id, { done: on }); if (on) say('Segnato: ' + done!.label.toLowerCase(), () => put(s.id, i.id, { done: false })) }
  return <ul className="rows">{list.map((i) => {
    const name = s.label(i) || 'Senza nome', sub = s.sub?.(i), tail = s.tail?.(i), who = votes.filter((v) => v.col === s.id && v.item === i.id).map((v) => v.member), mine = who.includes(me)
    return <li key={i.id} data-done={done && i.done ? '' : undefined}>
      {done && <label className="tick"><input type="checkbox" checked={!!i.done} onChange={(e) => tick(i, e.target.checked)} aria-label={`${done.label}: ${name}`} /></label>}
      <Link to={`../${s.path}/${i.id}`}><b>{name}</b>{sub && <span>{sub}</span>}</Link>
      {tail && <span className="tail">{tail}</span>}
      {phone && telOf(i[phone.k]) && <a className="vote" href={'tel:' + telOf(i[phone.k])} aria-label={'Chiama ' + name}><Icon name="phone" size={20} /></a>}
      {s.votes && <button type="button" className="vote" disabled={!me} aria-pressed={mine} aria-label={'Mi piace: ' + name} onClick={() => vote(s.id, i.id, me, !mine)}><Icon name="star" size={20} />{who.length || ''}</button>}
    </li>
  })}</ul>
}
