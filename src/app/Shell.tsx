import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation, useParams } from 'react-router-dom'
import { inSpace, sections } from '../core/sections'
import { useTrip } from '../core/store'
import { Icon } from '../ui/Icon'
import { pathOf, SPACES } from './spaces'
import { TripMenu } from './TripMenu'

export function Shell() {
  const { trip: id = '' } = useParams(), { pathname } = useLocation(), { trip } = useTrip()
  const [menu, setMenu] = useState(false), main = useRef<HTMLElement>(null), first = useRef(pathname)
  const here = decodeURI(pathname).split('/')[2] || '', section = sections.find((s) => s.path === here), space = section?.space ?? SPACES.find((s) => s.id === here)?.id
  const subs = space ? inSpace(space) : []
  const title = section?.title || SPACES.find((s) => s.id === space)?.title
  useEffect(() => { document.title = [title, trip.name].filter(Boolean).join(' · ') }, [title, trip.name])
  useEffect(() => { // pagina nuova: si riparte dall'alto e chi usa un lettore di schermo la sente
    setMenu(false)
    document.querySelector('.tabs [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
    if (first.current === pathname) return
    first.current = ''; scrollTo(0, 0); main.current?.focus({ preventScroll: true })
  }, [pathname])
  const name = <button className="trip" onClick={() => setMenu(true)} aria-haspopup="dialog"><span>{trip.name}</span><Icon name="chevron-down" size={18} /></button>
  const sub = (cls: string) => subs.length > 1 && <div className={cls}>{subs.map((s) => <Link key={s.id} to={`/${id}/${s.path}`} aria-current={s === section ? 'page' : undefined}>{s.title}</Link>)}</div>
  return <div className="app" data-over={space === 'oggi' ? '' : undefined}>
    <a className="skip" href="#contenuto" onClick={(e) => { e.preventDefault(); main.current?.focus() }}>Vai al contenuto</a>
    <div className="side">{name}
      <nav aria-label="Spazi">{SPACES.map((s) => <div key={s.id} className="space">
        <Link to={`/${id}/${pathOf(s.id)}`} aria-current={s.id === space ? 'page' : undefined}><Icon name={s.icon} />{s.title}</Link>
        {s.id === space && sub('subs')}</div>)}</nav>
    </div>
    <header className="top">{name}</header>
    <main id="contenuto" ref={main} tabIndex={-1}><NetNote />{sub('tabs')}<Outlet /></main>
    {menu && <TripMenu onClose={() => setMenu(false)} />}
  </div>
}

function NetNote() {
  const { offline, pending, syncedAt } = useTrip()
  if (!offline) return null
  const at = syncedAt ? new Date(syncedAt).toLocaleString('it-IT', { ...(Date.now() - syncedAt > 864e5 && { day: 'numeric', month: 'short' }), hour: '2-digit', minute: '2-digit' }) : ''
  return <p className="net"><Icon name="wifi-off" size={18} />Senza rete{at && ', dati delle ' + at}{pending > 0 && <strong>{pending === 1 ? '1 modifica in attesa' : pending + ' modifiche in attesa'}</strong>}</p>
}
