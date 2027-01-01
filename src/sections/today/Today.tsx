import { useRef, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Gallery } from '../../app/Gallery'
import { Linkify } from '../../app/Linkify'
import { Tile } from '../../app/Tile'
import { useSections } from '../../app/useSections'
import { moveText, settle } from '../../core/costs'
import { shared } from '../../core/photos'
import { coverOf, nextStop, skyOf, plan, stopsOf, type Day } from '../../core/plan'
import { useDayRoad } from '../../core/route'
import { useTrip } from '../../core/store'
import type { Item } from '../../core/types'
import { clock, daylight } from '../../core/sun'
import { daysTo, phase, span } from '../../core/time'
import { fdate, goTo, lines, point, str, today, upper } from '../../core/util'
import { useWeather } from '../../core/weather'
import { Button } from '../../ui/Button'
import { Icon } from '../../ui/Icon'
import { Img } from '../../ui/Img'
import { facts } from '../days/Showcase'
import './today.css'

const Poster = ({ cover, color, title, children, sos }: { cover?: string; color?: string; title: string; children?: ReactNode; sos?: string }) =>
  <section className="hero now on-photo" data-photo={cover ? '' : undefined} style={{ '--t': color } as CSSProperties}><Img src={cover} />
    {sos && <a className="sos" href={'tel:' + sos}><Icon name="phone" size={18} /><span>Emergenza </span>{sos}</a>}
    <div><h1>{title}</h1>{children}</div></section>

export function Today() {
  const t = useTrip(), now = today(), days = plan(t.col('days'), t.col('places'), t.photos), p = phase(t.trip, days, now), { start, end } = span(t.trip, days)
  if (p === 'during') {
    const d = days.find((x) => x.date === now) ?? days.filter((x) => str(x.date) < now && x.date).at(-1) ?? days[0]
    if (d) return <During days={days} d={d} now={now} />
  }
  const first = days[0], n = start ? daysTo(start, now) : 0
  const dates = start && end ? `${fdate(start, { day: 'numeric', month: 'long' })} – ${fdate(end, { day: 'numeric', month: 'long', year: 'numeric' })}` : ''
  const title = p === 'before' ? (n === 1 ? 'Si parte domani' : `Mancano ${n} giorni`) : p === 'after' ? 'Bentornati' : t.trip.name
  return <>
    <Poster cover={t.trip.cover ?? first?.cover} color={t.trip.color ?? first?.color} title={title} sos={p === 'during' ? t.trip.sos : undefined}>{dates && <p>{p === 'during' ? dates : `${t.trip.name}, ${dates}`}</p>}
      <div className="row"><Link className="btn photo" to="../viaggio?g=1">{p === 'after' ? 'Rivedi il viaggio' : 'Guarda il viaggio'}</Link></div></Poster>
    <div className="body">{p === 'after' && <Memories />}{p === 'before' && <><Todo /><Progress nights={start && end ? daysTo(end, start) : 0} /></>}{p === 'undated' && <p className="mu">Il viaggio non ha ancora le date. Scrivile nei giorni: qui comparirà quanto manca alla partenza.</p>}
      {p !== 'after' && first && <section><h2>Si comincia da qui</h2><ul className="links"><li><Link to="../viaggio?g=1"><Icon name="route" /><b>{str(first.title) || 'Giorno 1'}</b><span>{fdate(first.date)}</span></Link></li></ul></section>}
      {p !== 'after' && <Travel keys={['flyOut', 'car', 'flyBack']} />}</div>
  </>
}

/* Dopo il viaggio: i ricordi e i conti ancora aperti. */
function Memories() {
  const { col, trip, photos } = useTrip(), { moves, odd } = settle(col('costs'), trip), pics = shared(photos)
  return <><section><h2>Da rileggere</h2><ul className="links"><li><Link to="../diario?g=1"><Icon name="pencil" /><b>Diario</b><span>{col('diary').length === 1 ? '1 nota' : col('diary').length + ' note'}</span></Link></li></ul></section>
    {pics.length > 0 && <section><h2>Foto</h2><Gallery photos={pics.slice(0, 6)} /><Link to="../foto">{pics.length === 1 ? 'Apri le foto' : `Tutte le ${pics.length} foto`}</Link></section>}
    {(moves.length > 0 || odd.length > 0) && <section><h2>Conti da chiudere</h2><ul className="dots">{moves.map((m) => <li key={m[0] + m[1]}>{moveText(m)}</li>)}{odd.length > 0 && <li>{odd.length === 1 ? '1 spesa' : odd.length + ' spese'} da sistemare</li>}</ul><Link to="../spese">Apri le spese</Link></section>}</>
}

/* Voli e auto, dai dati del viaggio. */
function Travel({ keys }: { keys: ('flyOut' | 'flyBack' | 'car')[] }) {
  const i = useTrip().col('trip').find((x) => x.id === 'info'), has = keys.filter((k) => str(i?.[k]))
  return has.length ? <section><h2>Voli e auto</h2><dl>{has.map((k) => <div key={k}><dt>{{ flyOut: 'Andata', flyBack: 'Ritorno', car: 'Auto' }[k]}</dt><dd><Linkify text={str(i![k])} /></dd></div>)}</dl></section> : null
}

/* Quanto manca: notti prenotate e bagaglio. */
function Progress({ nights }: { nights: number }) {
  const { col } = useTrip(), booked = col('stays').filter((x) => x.status === 'Prenotato').reduce((a, x) => a + (Number(x.nights) || 0), 0), pack = col('pack'), got = pack.filter((x) => x.done).length
  const rows = [nights > 0 && ['../alloggi', 'bed-double', 'Notti prenotate', `${booked} di ${nights}`], pack.length > 0 && ['../bagaglio', 'backpack', 'Bagaglio pronto', `${got} di ${pack.length}`]].filter((x) => x !== false) as [string, 'backpack', string, string][]
  return rows.length ? <section><h2>A che punto siamo</h2><ul className="links">{rows.map(([to, icon, name, n]) => <li key={to}><Link to={to}><Icon name={icon} /><b>{name}</b> <span>{n}</span></Link></li>)}</ul></section> : null
}

function Todo() {
  const { col, put, say } = useTrip(), due = (x: Item) => str(x.due) || '9'
  const open = col('tasks').filter((x) => !x.done).sort((a, b) => due(a).localeCompare(due(b)) || a.o - b.o)
  if (!open.length) return null
  return <section><h2>Da sistemare prima di partire</h2>
    <ul className="todo" aria-label="Da sistemare">{open.slice(0, 3).map((x) => <li key={x.id}><label><input type="checkbox" checked={false} onChange={() => { put('tasks', x.id, { done: true }); say('Segnato come fatto', () => put('tasks', x.id, { done: false })) }} />
      <b>{str(x.text)}</b>{str(x.due) && <span>entro {fdate(x.due, { day: 'numeric', month: 'long' })}</span>}</label></li>)}</ul>
    {open.length > 3 && <p className="mu">{open.length - 3 === 1 ? 'Ne resta un\'altra.' : `Ne restano altre ${open.length - 3}.`}</p>}</section>
}

function During({ days, d, now }: { days: Day[]; d: Day; now: string }) {
  const { col, photos, put, say, trip: { sos } } = useTrip(), { stops } = useDayRoad(days, d.n, col('places')), next = nextStop(stops), at = next && point(next)
  const here = skyOf(stops), sun = here && daylight(now, ...here), live = useSections().filter((s) => s.special)
  const w = useWeather(here, now), rest = stops.filter((s) => s !== next && !s.seen)
  const tomorrow = days[d.n], soon = (tomorrow && stopsOf(tomorrow, col('places')).map(point).find(Boolean)) || null
  useWeather(soon, str(tomorrow?.date)) // scaricato adesso: domattina potrebbe non esserci rete
  const tap = useRef(-1e9), mark = (on: boolean) => put('places', next!.id, { seen: on }), old = w && Date.now() - w.at > 36e5
  return <>
    {next ? <Poster sos={sos} cover={coverOf('places', next, photos) ?? d.cover} color={d.color} title={str(next.name)}><p>{facts(next) || 'Giorno ' + d.n}</p>
      <div className="row">{at && <a className="btn photo" href={goTo(at)} target="_blank" rel="noopener noreferrer"><Icon name="navigation" size={20} />Portami lì</a>}
        <Button kind="ghost" onClick={(e) => { if (e.timeStamp - tap.current < 400) return; tap.current = e.timeStamp; mark(true); /* un doppio tocco segnerebbe anche la tappa dopo */ say('Segnato come visto', () => mark(false)) }}><Icon name="check" size={20} />Fatto</Button>
        <Link className="btn ghost" to={'../luoghi/' + next.id}>Scheda</Link></div></Poster>
      : <Poster sos={sos} cover={d.cover} color={d.color} title={stops.length && str(d.base) ? 'Stanotte a ' + str(d.base) : str(d.title) || 'Giorno ' + d.n}><p>{stops.length ? 'Per oggi avete visto tutto.' : upper(fdate(d.date))}</p>
        <div className="row"><Link className="btn photo" to={'../viaggio?g=' + d.n}>Apri il giorno {d.n}</Link></div></Poster>}
    {rest.length > 0 && <section className="strip"><h2>Poi, oggi</h2><ul className="rail small">{rest.map((s) => <li key={s.id}><Tile to={'../luoghi/' + s.id} name={str(s.name)} sub={facts(s)} cover={coverOf('places', s, photos)} color={d.color} /></li>)}</ul></section>}
    <div className="body cols">
      <div className="text">{lines(d.stops).length > 0 && <section><h2>Programma del giorno {d.n}</h2><ul className="dots">{lines(d.stops).map((x, i) => <li key={i}><Linkify text={x} /></li>)}</ul></section>}
        {lines(d.notes).length > 0 && <section><h2>Note</h2>{lines(d.notes).map((x, i) => <p key={i}><Linkify text={x} /></p>)}</section>}</div>
      <aside>{d.n === 1 && <Travel keys={['flyOut', 'car']} />}{d.n === days.length && <Travel keys={['flyBack', 'car']} />}{w && <section className="wx"><h2>Meteo</h2><p><b>{w.sky}</b>, {Math.round(w.hi)}° di giorno e {Math.round(w.lo)}° di notte</p>
        <p>Vento {Math.round(w.wind)} m/s, raffiche {Math.round(w.gust)} m/s{w.rain >= 0.1 && `. Pioggia ${w.rain.toFixed(1).replace('.', ',')} mm`}</p>
        {w.gust >= 20 && <p className="warn">Raffiche forti: tenete le portiere dell'auto ed evitate i sentieri esposti.</p>}
        <p className="mu">{old && `Letto ${new Date(w.at).toLocaleString('it-IT', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}. `}Fonte Open-Meteo</p></section>}
        {sun && <dl><div><dt>Alba e tramonto</dt><dd>{sun.rise && sun.set ? `${clock(sun.rise, w?.zone)} – ${clock(sun.set, w?.zone)}` : sun.hours ? 'Il sole non tramonta' : 'Il sole non sorge'}</dd></div></dl>}
        {live.length > 0 && <section><h2>Da controllare</h2><ul className="links">{live.map((s) => <li key={s.id}><Link to={'../' + s.path}><Icon name={s.icon ?? 'map-pin'} size={20} /><b>{s.title}</b></Link></li>)}</ul></section>}
        {str(d.base) && next && <dl><div><dt>Stanotte</dt><dd>{str(d.base)}</dd></div></dl>}</aside>
    </div>
  </>
}
