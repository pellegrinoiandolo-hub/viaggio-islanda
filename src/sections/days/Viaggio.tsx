import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AddButton } from '../../app/AddButton'
import { Form } from '../../app/Form'
import { Linkify } from '../../app/Linkify'
import { Tile } from '../../app/Tile'
import { coverOf, gemsOf, mapsRoute, plan, type Day } from '../../core/plan'
import { useDayRoad } from '../../core/route'
import { useTrip } from '../../core/store'
import { calm, dayNum, fdate, lines, point, str, today, upper } from '../../core/util'
import { Button } from '../../ui/Button'
import { Icon } from '../../ui/Icon'
import { Img } from '../../ui/Img'
import { useWide } from '../../ui/useWide'
import { days as section } from './index'
import { Showcase } from './Showcase'
import './viaggio.css'

const DayMap = lazy(() => import('./DayMap'))

/* I manifesti scelgono il giorno. Sul computer stanno affiancati e il giorno è sotto; sul telefono il giorno si apre sotto il suo manifesto. */
export function Viaggio() {
  const t = useTrip(), [q, setQ] = useSearchParams(), wide = useWide()
  const days = plan(t.col('days'), t.col('places'), t.photos)
  const now = days.find((d) => d.date === today())?.n ?? 1, asked = Number(q.get('g')), open = days.some((d) => d.n === asked) ? asked : now, map = q.get('vista') === 'mappa'
  const set = (k: string, v: string) => setQ((p) => { v ? p.set(k, v) : p.delete(k); return p }, { replace: true })
  const box = useRef<HTMLDivElement>(null), [edit, setEdit] = useState(''), seen = useRef(0)

  useEffect(() => { // il manifesto aperto deve vedersi: di lato sul computer, in alto sul telefono
    const el = box.current?.querySelector<HTMLElement>('[data-open]'), start = !seen.current
    if (!el || (start && open === 1)) { seen.current = open; return }
    seen.current = open
    const go = () => { if (wide) box.current!.scrollTo({ left: el.offsetLeft - (box.current!.clientWidth - el.offsetWidth) / 2, behavior: start || calm() ? 'auto' : 'smooth' }); else el.scrollIntoView({ block: 'start', behavior: start || calm() ? 'auto' : 'smooth' }) }
    const f = requestAnimationFrame(go), z = wide ? setTimeout(go, 300) : 0 // alla fine dell'apertura la larghezza è quella giusta
    return () => { cancelAnimationFrame(f); clearTimeout(z) }
  }, [open, wide])

  const step = (e: React.KeyboardEvent) => {
    const d = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key]
    if (!d || !(e.target as HTMLElement).matches('.poster > button')) return
    e.preventDefault()
    const all = [...box.current!.querySelectorAll<HTMLElement>('.poster > button')]
    all[all.indexOf(e.target as HTMLElement) + d]?.focus()
  }
  const detail = days.length > 0 && <Detail key={open} days={days} d={days[open - 1]!} map={map} onMap={(on) => set('vista', on ? 'mappa' : '')} onEdit={setEdit} />
  return <div className="viaggio">
    {!days.length && <div className="body"><h1>Viaggio</h1><p className="mu">Ancora nessun giorno. Aggiungi il primo e assegna i luoghi con «Giorno 1».</p></div>}
    {days.length > 0 && <div ref={box} className="posters on-photo" role="group" aria-label="Giorni" onKeyDown={step}>
      {days.map((d) => <div key={d.id} className="day" style={{ '--t': d.color } as CSSProperties}>
        <div className="poster" data-open={d.n === open ? '' : undefined} data-photo={d.cover ? '' : undefined}>
          <Img src={d.cover} lazy={Math.abs(d.n - open) > 4} />
          <button type="button" aria-current={d.n === open ? 'true' : undefined} onClick={() => set('g', String(d.n))}><span className="sr">Giorno </span><b>{d.n}</b> <span className={d.n === open ? 'sr' : 'name'}>{str(d.title)}</span></button>
          {d.n === open && <div className="title"><h1 data-size={str(d.title).length > 40 ? 's' : str(d.title).length > 22 ? 'm' : undefined}>{str(d.title) || 'Giorno ' + d.n}</h1>
            <p>{[upper(fdate(d.date)), str(d.base) && 'notte a ' + str(d.base)].filter(Boolean).join(', ')}</p></div>}
        </div>
        {!wide && d.n === open && detail}
      </div>)}
    </div>}
    {wide && detail}
    <div className="body"><AddButton s={section} onAdd={() => set('g', String(days.length + 1))} /></div>
    {edit && <Form key={edit} s={section} id={edit} onClose={() => setEdit('')} />}
  </div>
}

function Detail({ days, d, map, onMap, onEdit }: { days: Day[]; d: Day; map: boolean; onMap(on: boolean): void; onEdit(id: string): void }) {
  const t = useTrip(), places = t.col('places'), { stops, legs, straight } = useDayRoad(days, d.n, places)
  const gems = gemsOf(d, places), hikes = t.col('hikes').filter((h) => dayNum(h.day) === d.n), points = [...stops, ...gems].some(point), total = legs?.reduce((a, l) => a + l.km, 0)
  return <section className="detail" aria-label={'Giorno ' + d.n}>
    <div className="stage on-photo">
      <div className="bar"><h2>Le tappe del giorno</h2>{points && <div className="seg">
        <button type="button" aria-pressed={!map} onClick={() => onMap(false)}><Icon name="image" size={18} />Foto</button><button type="button" aria-pressed={map} onClick={() => onMap(true)}><Icon name="map" size={18} />Mappa</button></div>}</div>
      {map && points ? <Suspense fallback={<div className="map" />}><DayMap stops={stops} gems={gems} legs={legs} straight={straight} color={d.color} /></Suspense>
        : stops.length ? <Showcase stops={stops} /> : <p className="none">Nessun luogo per questo giorno. Per aggiungerne uno, scrivi «Giorno {d.n}» nella scheda di un luogo.</p>}
    </div>
    <div className="body cols">
      <div className="text">
        {lines(d.stops).length > 0 && <section><h2>Programma</h2><ul className="dots">{lines(d.stops).map((x, i) => <li key={i}><Linkify text={x} /></li>)}</ul></section>}
        {lines(d.notes).length > 0 && <section><h2>Note</h2>{lines(d.notes).map((x, i) => <p key={i}><Linkify text={x} /></p>)}</section>}
      </div>
      <aside><dl>{str(d.drive) && <div><dt>In auto</dt><dd>{str(d.drive)}</dd></div>}{!!total && <div><dt>Strada fino all'ultima tappa</dt><dd>{total} km</dd></div>}{str(d.base) && <div><dt>Dove si dorme</dt><dd>{str(d.base)}</dd></div>}</dl>
        {straight.length > 1 && <a className="btn quiet" href={mapsRoute(straight)} target="_blank" rel="noopener noreferrer"><Icon name="external-link" size={18} />Apri il percorso in Google Maps</a>}
        <div className="row"><Button onClick={() => onEdit(d.id)}><Icon name="pencil" size={18} />Modifica il giorno</Button></div></aside>
    </div>
    {gems.length > 0 && <section className="strip"><h2>Chicche lungo la strada</h2><ul className="rail small">{gems.map((g) => <li key={g.id}><Tile to={'../luoghi/' + g.id} name={str(g.name)} sub={str(g.time)} cover={coverOf('places', g, t.photos)} icon="gem" seen={!!g.seen} color={d.color} /></li>)}</ul></section>}
    {hikes.length > 0 && <section className="strip"><h2>Escursioni</h2><ul className="links">{hikes.map((h) => <li key={h.id}><Link to={'../escursioni/' + h.id}><Icon name="footprints" /><b>{str(h.name)}</b><span>{[str(h.km) && str(h.km).replace('.', ',') + ' km', str(h.level)].filter(Boolean).join(' · ')}</span></Link></li>)}</ul></section>}
    
  </section>
}
