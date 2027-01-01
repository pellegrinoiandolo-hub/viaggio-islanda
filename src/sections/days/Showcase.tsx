import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Tile } from '../../app/Tile'
import { coverOf, nextStop, type Stop } from '../../core/plan'
import { useTrip } from '../../core/store'
import { calm, goTo, point, str } from '../../core/util'
import { Icon } from '../../ui/Icon'

export const facts = (s: Stop) => [str(s.at), str(s.time), s.km ? s.km + ' km' : ''].filter(Boolean).join(' · ')

/* Le tappe da scorrere. Quella scelta (all'inizio la prossima da vedere) è più larga e ha i comandi. */
export function Showcase({ stops }: { stops: Stop[] }) {
  const { photos } = useTrip(), [id, setId] = useState(() => (nextStop(stops) || stops[0])?.id), ref = useRef<HTMLUListElement>(null)
  const pick = (id: string) => { setId(id); requestAnimationFrame(() => { const el = ref.current?.querySelector<HTMLElement>('[data-open]'); el?.querySelector('a')?.focus({ preventScroll: true }); el?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: calm() ? 'auto' : 'smooth' }) }) }
  return <ul className="rail" ref={ref} aria-label="Tappe del giorno">{stops.map((s) => {
    const at = point(s), p = { name: str(s.name), sub: facts(s), cover: coverOf('places', s, photos), seen: !!s.seen }
    return <li key={s.id}>{s.id !== id ? <Tile {...p} onClick={() => pick(s.id)} />
      : <Tile {...p}><div className="row">{at && <a className="btn photo" href={goTo(at)} target="_blank" rel="noopener noreferrer"><Icon name="navigation" size={20} />Portami lì</a>}<Link className="btn ghost" to={'../luoghi/' + s.id}>Scheda</Link></div></Tile>}</li>
  })}</ul>
}
