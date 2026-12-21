import { useNavigate } from 'react-router-dom'
import { COAST, P } from '../lib/coast.js'
import { dayNum } from '../lib/util.js'

const ICE = [[-16.75, 64.42, 135, 78], [-20.1, 64.65, 44, 30], [-19.1, 63.65, 36, 20], [-18.8, 64.82, 30, 20], [-19.62, 63.63, 14, 8]]

export default function TripMap({ places = [], highlightDay }) {
  const nav = useNavigate()
  const pts = places.filter((d) => d.lat != null && d.lon != null && isFinite(+d.lat) && isFinite(+d.lon))
    .sort((a, b) => dayNum(a.day) - dayNum(b.day) || a.o - b.o)
  const xy = (d) => P(+d.lon, +d.lat).map(Number)
  const land = 'M' + COAST.map((c) => P(...c).join(',')).join('L') + 'Z'
  const route = pts.length > 1 ? 'M' + pts.map((d) => xy(d).join(',')).join('L') : ''
  const [rx, ry] = P(-22.2, 64.3).map(Number), [vx, vy] = P(-16.75, 64.45).map(Number)
  return (
    <svg className="map" viewBox="0 0 1000 700" role="img" aria-label="Mappa dell'Islanda con le tappe del viaggio">
      <path className="land" d={land} />
      {ICE.map(([x, y, a, b], i) => { const [cx, cy] = P(x, y); return <ellipse key={i} className="ice" cx={cx} cy={cy} rx={a} ry={b} /> })}
      <text className="lbl" x={rx} y={ry} textAnchor="end">Reykjavík</text>
      <text className="lbl lbl-ice" x={vx} y={vy} textAnchor="middle">Vatnajökull</text>
      {route && <path className="route" d={route} />}
      {pts.map((d) => {
        const [x, y] = xy(d), n = dayNum(d.day), on = highlightDay && n === highlightDay
        return (
          <g key={d.id} className={'pt' + (on ? ' on' : '') + (highlightDay && !on ? ' dim' : '')} tabIndex={0} role="link" aria-label={d.name}
            onClick={() => nav('/luoghi#' + d.id)} onKeyDown={(e) => e.key === 'Enter' && nav('/luoghi#' + d.id)}>
            <title>{d.name}{d.day ? ' – ' + d.day : ''}</title>
            <circle cx={x} cy={y} r={on ? 17 : 13} />
            <text x={x} y={y}>{n < 99 ? n : '•'}</text>
          </g>)
      })}
    </svg>
  )
}
