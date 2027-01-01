import { coverOf, DAY_COLORS } from '../core/plan'
import { useTrip } from '../core/store'
import type { Item, Section } from '../core/types'
import { dayNum } from '../core/util'
import { AddButton } from './AddButton'
import { Tile } from './Tile'

/* Elenco standard di una sezione: se le voci hanno un giorno, è diviso per giorno. */
export function List({ s }: { s: Section }) {
  const { col, photos } = useTrip(), all = col(s.id), byDay = s.fields.some((f) => f.k === 'day')
  const groups = new Map<number, Item[]>()
  for (const i of all) { const n = byDay ? dayNum(i.day) : 0; groups.set(n, [...(groups.get(n) || []), i]) }
  return <div className="body">
    <header className="head"><h1>{s.title}</h1><AddButton s={s} /></header>
    {!all.length && <p className="mu">Ancora niente qui. Si comincia da «Aggiungi {s.one || 'voce'}».</p>}
    {[...groups].sort(([a], [b]) => (a || 999) - (b || 999)).map(([n, list]) => <section key={n}>
      {byDay && <h2>{n ? 'Giorno ' + n : 'Senza un giorno'}</h2>}
      <ul className="grid">{list.map((i) => <li key={i.id}><Tile to={i.id} name={s.label(i) || 'Senza nome'} sub={s.sub?.(i)} cover={coverOf(s.id, i, photos)} gem={!!i.gem} seen={!!i.seen} icon={s.icon} color={n ? DAY_COLORS[(n - 1) % DAY_COLORS.length] : undefined} /></li>)}</ul>
    </section>)}
  </div>
}
