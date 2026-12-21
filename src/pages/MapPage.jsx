import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTrip } from '../lib/store.jsx'
import TripMap from '../components/Map.jsx'
import { POI } from '../lib/poi.js'
import { dayNum, fdate, lines, variantStops } from '../lib/util.js'

const LAYERS = [['gems', 'Chicche', 'gem'], ['extra', 'Luoghi fuori programma', 'off'], ['trails', 'Partenze dei sentieri', 'trail']]
const load = () => { try { return JSON.parse(localStorage.getItem('isl-layers')) || null } catch { return null } }

export default function MapPage() {
  const t = useTrip(), [sp, setSp] = useSearchParams()
  const places = t.byCol.places || [], hikes = t.byCol.hikes || [], days = t.byCol.days || [], vars = t.byCol.variants || []
  const [show, setShow] = useState(() => load() || { gems: true, extra: true, trails: false, poi: [] })
  useEffect(() => { try { localStorage.setItem('isl-layers', JSON.stringify(show)) } catch {} }, [show])
  const vid = sp.get('v') || '', day = +sp.get('g') || 0
  const withMap = vars.map((v) => ({ v, stops: variantStops(v, places) })).filter((x) => x.stops.length > 1)
  const cur = withMap.find((x) => x.v.id === vid)
  const set = (k, val) => { const n = new URLSearchParams(sp); val ? n.set(k, val) : n.delete(k); if (k === 'v') n.delete('g'); setSp(n, { replace: true }) }
  const flip = (k) => setShow({ ...show, [k]: !show[k] })
  const flipPoi = (k) => { const p = show.poi || []; setShow({ ...show, poi: p.includes(k) ? p.filter((x) => x !== k) : [...p, k] }) }
  const today = useMemo(() => places.filter((p) => dayNum(p.day) === day).sort((a, b) => (a.gem ? 1 : 0) - (b.gem ? 1 : 0) || a.o - b.o), [places, day])
  const dd = days[day - 1]

  return <section className="page">
    <header className="page-head"><div><h1>Mappa</h1>
      <p className="lede">Le tappe del programma, le chicche lungo la strada, le partenze dei sentieri e i servizi: supermercati, benzina, piscine e bagni. Tocca un punto per aprirne la scheda.</p></div></header>
    <div className="filters map-filters">
      <select value={cur ? vid : ''} onChange={(e) => set('v', e.target.value)} aria-label="Itinerario da mostrare">
        <option value="">Il programma</option>{withMap.map(({ v }) => <option key={v.id} value={v.id}>Variante: {v.name || 'senza nome'}</option>)}</select>
      {!cur && <select value={day || ''} onChange={(e) => set('g', e.target.value)} aria-label="Giorno">
        <option value="">Tutti i giorni</option>{days.map((d, i) => <option key={d.id} value={i + 1}>Giorno {i + 1}{d.title ? ': ' + d.title : ''}</option>)}</select>}
    </div>
    <div className="layers" role="group" aria-label="Cosa mostrare">
      {LAYERS.map(([k, l, c]) => <button type="button" key={k} className={'pill sm' + (show[k] ? ' on' : '')} aria-pressed={!!show[k]} onClick={() => flip(k)}><i className={'key ' + c} />{l}</button>)}
      {Object.entries(POI).map(([k, p]) => { const on = (show.poi || []).includes(k)
        return <button type="button" key={k} className={'pill sm' + (on ? ' on' : '')} aria-pressed={on} onClick={() => flipPoi(k)}><i className="key dot" style={{ background: p.color }} />{p.label}</button> })}
    </div>
    <div className="panel map-panel"><TripMap tall places={places} hikes={hikes} show={show} highlightDay={cur ? null : day || null} variant={cur?.stops} /></div>
    <p className="note">I numeri viola sono i giorni del programma, i rombi gialli le chicche, i quadrati verdi le partenze dei sentieri. Supermercati, distributori, piscine e bagni vengono da OpenStreetMap: possono mancare o essere cambiati, e restano sul telefono per l'uso senza rete dopo averli aperti una volta.</p>
    {cur && <div className="panel"><h2 className="panel-title">{cur.v.name}</h2>{cur.v.swap && <p><b>Cambia:</b> {cur.v.swap}</p>}
      <ol>{lines(cur.v.plan).map((l, i) => <li key={i}>{l}</li>)}</ol>
      <p className="links"><Link to={'/varianti#' + cur.v.id}>Pro, contro e voti</Link></p></div>}
    {!cur && dd && <div className="panel"><h2 className="panel-title">Giorno {day}{dd.date ? ', ' + fdate(dd.date, { weekday: 'long', day: 'numeric', month: 'long' }) : ''}: {dd.title}</h2>
      {today.length ? <ul className="plain">{today.map((p) => <li key={p.id}><Link to={'/luoghi#' + p.id}>{p.name}</Link>{p.gem && <span className="badge gem">Chicca</span>}{p.time && <span className="note"> {p.time}</span>}</li>)}</ul> : <p className="note">Nessun luogo con coordinate per questo giorno.</p>}
      <p className="links"><Link to={'/itinerario#' + dd.id}>Programma del giorno</Link></p></div>}
  </section>
}
