import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useSections } from '../../app/useSections'
import { kv } from '../../core/kv'
import { PACKS } from '../../core/packs'
import { DAY_COLORS, plan, stopsOf, variantStops, type Stop } from '../../core/plan'
import { dayPoints, useRoads } from '../../core/route'
import { useTrip } from '../../core/store'
import type { Item, Layer } from '../../core/types'
import { dayNum, point, str } from '../../core/util'
import DayMap from '../days/DayMap'
import '../days/viaggio.css'
import './map.css'

const spots = (list: Item[], path: string, label: (i: Item) => string) => list.filter(point).map((i) => ({ at: point(i)!, name: label(i) || 'Senza nome', to: `${path}/${i.id}` }))

/* Tutto il viaggio, un giorno o una variante, più i punti che si accendono e si spengono. */
export default function TripMap() {
  const t = useTrip(), sections = useSections(), [q, setQ] = useSearchParams(), list = t.col('days'), places = t.col('places'), vars = t.col('variants')
  const days = useMemo(() => plan(list, places), [list, places]), variants = vars.filter((v) => variantStops(v, places).length > 1)
  const v = variants.find((x) => x.id === q.get('v')), d = v ? undefined : days.find((x) => String(x.n) === q.get('g'))
  const [more, setMore] = useState<Layer[]>([]), [show, setShow] = useState<Record<string, boolean>>({}), pack = PACKS[t.trip.pack ?? '']
  useEffect(() => { kv.get<Record<string, boolean>>('livelli').then((x) => { if (x) setShow((now) => ({ ...x, ...now })) }) }, [])
  useEffect(() => { let on = true; setMore([]); pack?.layers?.().then((x) => { if (on) setMore(x) }, () => {}); return () => { on = false } }, [pack])

  /* Luoghi e ogni altra sezione che ha una posizione, comprese quelle create dal gruppo. */
  const own = useMemo((): Layer[] => [
    { id: 'gems', name: 'Chicche', color: 'var(--gem)', points: spots(places.filter((p) => p.gem), 'luoghi', (p) => str(p.name)) },
    { id: 'extra', name: 'Fuori programma', color: '#fff', points: spots(places.filter((p) => !p.gem && !list[dayNum(p.day) - 1]), 'luoghi', (p) => str(p.name)) },
    ...sections.filter((s) => s.id !== 'places' && s.fields.some((f) => f.k === 'lat')).map((s, i) => ({ id: s.id, name: s.title, color: DAY_COLORS[(i + 3) % DAY_COLORS.length]!, points: spots(t.col(s.id), s.path, s.label) })),
  ].filter((l) => l.points.length), [places, list, sections, t.col])
  const isOn = (l: Layer) => show[l.id] ?? own.includes(l), layers = useMemo(() => [...own, ...more].filter(isOn), [own, more, show]) // eslint-disable-line react-hooks/exhaustive-deps
  const flip = (l: Layer) => { const next = { ...show, [l.id]: !isOn(l) }; setShow(next); kv.set('livelli', next) }

  const chosen = d ? [d] : v ? [] : days
  const stops: Stop[] = v ? variantStops(v, places) : chosen.flatMap((x) => stopsOf(x, places).map((s) => (d ? s : { ...s, n: x.n, color: x.color })))
  const ways = v ? [{ pts: stops.map((s) => point(s)!), color: DAY_COLORS[3]! }] : chosen.map((x) => ({ pts: dayPoints(days, x.n, places), color: x.color }))
  const roads = useRoads(ways.map((w) => w.pts)), empty = !stops.some(point), all = empty ? own.flatMap((l) => l.points.map((p) => p.at)) : []
  const legs = ways.flatMap((w, i) => (roads[i] === null ? [{ line: w.pts, color: w.color, dash: true }] : (roads[i] ?? []).map((l) => ({ line: l.line, color: w.color }))))
  const go = (x: string) => setQ(x ? { [x[0]!]: x.slice(1) } : {}, { replace: true })
  return <div className="trip-map"><div className="body"><h1>Mappa</h1>
    {days.length + variants.length > 0 && <label className="field"><span>Percorso</span><select value={v ? 'v' + v.id : d ? 'g' + d.n : ''} onChange={(e) => go(e.target.value)}>
      <option value="">Tutto il viaggio</option>{days.map((x) => <option key={x.id} value={'g' + x.n}>Giorno {x.n}{str(x.title) && ': ' + str(x.title)}</option>)}{variants.map((x) => <option key={x.id} value={'v' + x.id}>Variante: {str(x.name) || 'senza nome'}</option>)}</select></label>}</div>
    {empty && !all.length ? <div className="body"><p>{d ? 'Nessun luogo di questo giorno ha una posizione.' : 'Nessun luogo ha una posizione.'} Latitudine e longitudine si scrivono nella scheda di un luogo.</p></div>
      : <DayMap name="Mappa del viaggio" stops={stops} gems={[]} legs={legs} straight={all} color={d?.color ?? DAY_COLORS[3]!} layers={layers} />}
    {(!empty || all.length > 0) && <div className="body">
      {own.length + more.length > 0 && <div className="chips" role="group" aria-label="Cosa mostrare">{[...own, ...more].map((l) => <button key={l.id} type="button" aria-pressed={isOn(l)} onClick={() => flip(l)}><i style={{ background: l.color }} />{l.name}</button>)}</div>}
      <p className="mu">{d || v ? 'I numeri seguono l\'ordine delle tappe.' : 'Il numero e il colore sono quelli del giorno.'} Tocca un punto per aprirlo.{more.length > 0 && ' Supermercati, distributori, piscine e bagni vengono da OpenStreetMap: possono mancare o essere cambiati.'}</p>
      {d && <Link to={'../viaggio?g=' + d.n}>Apri il giorno</Link>}{v && <Link to={'../varianti/' + v.id}>Apri la variante</Link>}</div>}
  </div>
}
