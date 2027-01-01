import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { search } from '../core/search'
import { useTrip } from '../core/store'
import { Icon } from '../ui/Icon'
import { Sheet } from '../ui/Sheet'
import { useSections } from './useSections'

const MAX = 8
export function Search({ onClose }: { onClose(): void }) {
  const { trip: id } = useParams(), sections = useSections(), { col } = useTrip(), [q, setQ] = useState(''), box = useRef<HTMLInputElement>(null), hits = search(q, sections, col), found = sections.filter((s) => hits.some((h) => h.s === s))
  useEffect(() => { box.current?.focus() }, [])
  return <Sheet title="Cerca" onClose={onClose}>
    <label className="field"><span>In tutto il viaggio</span><input ref={box} type="search" value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="search" autoComplete="off" /></label>
    <p className="sr" role="status">{q.trim().length > 1 && `${hits.length} risultati`}</p>
    {q.trim().length > 1 && !hits.length && <p className="mu">Niente con «{q.trim()}».</p>}
    {found.map((s) => { const list = hits.filter((h) => h.s === s)
      return <section key={s.id} className="hits"><h3>{s.title}</h3><ul className="links">{list.slice(0, MAX).map(({ i, where }) => <li key={i.id}><Link replace to={`/${id}/${s.link?.(i, col) ?? `${s.path}/${i.id}`}`} onClick={onClose}><Icon name={s.icon ?? 'map-pin'} size={20} /><b>{s.label(i) || 'Senza nome'}</b>{where && <span>{where}</span>}</Link></li>)}</ul>
        {list.length > MAX && <p className="mu">E altri {list.length - MAX}: aggiungi una parola per restringere.</p>}</section> })}
  </Sheet>
}
