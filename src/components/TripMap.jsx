import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { COAST } from '../lib/coast.js'
import { dayNum } from '../lib/util.js'

const LS = { get: (k) => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } }
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

/* Driving route through the points, one geometry per leg, from the public OSRM server. Kept on the device. */
async function road(pts) {
  const coords = pts.map((p) => (+p.lon).toFixed(4) + ',' + (+p.lat).toFixed(4)).join(';')
  const key = 'isl-route', c = LS.get(key)
  if (c?.coords === coords) return c.legs
  const r = await fetch('https://router.project-osrm.org/route/v1/driving/' + coords + '?overview=false&steps=true&geometries=geojson')
  if (!r.ok) throw new Error('route ' + r.status)
  const j = await r.json()
  if (j.code !== 'Ok') throw new Error(j.code)
  const legs = j.routes[0].legs.map((l) => l.steps.flatMap((s) => s.geometry.coordinates).map(([x, y]) => [+y.toFixed(5), +x.toFixed(5)]))
  LS.set(key, { coords, legs })
  return legs
}

export default function TripMap({ places = [], highlightDay }) {
  const nav = useNavigate(), box = useRef(null), map = useRef(null), layer = useRef(null)
  const [big, setBig] = useState(false), [legs, setLegs] = useState(null)
  const pts = places.filter((d) => d.lat != null && d.lon != null && d.lat !== '' && isFinite(+d.lat) && isFinite(+d.lon))
    .sort((a, b) => dayNum(a.day) - dayNum(b.day) || a.o - b.o)
  const sig = pts.map((p) => p.id + p.lat + p.lon + p.day).join('|')

  useEffect(() => { // map, tiles and the coastline drawn underneath (visible when tiles can't load offline)
    const m = L.map(box.current, { scrollWheelZoom: false, dragging: !L.Browser.mobile, tap: false, zoomSnap: 0.5 })
    m.createPane('coast').style.zIndex = 150
    L.polygon(COAST.map(([x, y]) => [y, x]), { pane: 'coast', color: '#9FB39A', weight: 1, fillColor: '#D6E3CC', fillOpacity: 1, interactive: false }).addTo(m)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 17, crossOrigin: true, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m)
    m.on('click focus', () => m.scrollWheelZoom.enable())
    m.setView([64.8, -18.6], 6)
    map.current = m
    return () => { m.remove(); map.current = null }
  }, [])

  useEffect(() => {
    if (pts.length < 2) { setLegs(null); return }
    let alive = true
    road(pts).then((l) => alive && setLegs(l)).catch(() => alive && setLegs(null))
    return () => { alive = false }
  }, [sig]) // eslint-disable-line

  useEffect(() => { // markers and route
    const m = map.current; if (!m) return
    layer.current?.remove()
    const g = L.layerGroup().addTo(m); layer.current = g
    for (let i = 1; i < pts.length; i++) {
      const on = highlightDay && dayNum(pts[i].day) === highlightDay
      const line = legs?.[i - 1] || [[+pts[i - 1].lat, +pts[i - 1].lon], [+pts[i].lat, +pts[i].lon]]
      L.polyline(line, { color: on ? '#B23A26' : '#5B4BA6', weight: on ? 5 : 4, opacity: highlightDay && !on ? 0.45 : 0.9, dashArray: legs ? null : '8 7', interactive: false }).addTo(g)
    }
    for (const d of pts) {
      const n = dayNum(d.day), on = highlightDay && n === highlightDay
      const icon = L.divIcon({ className: 'pin' + (on ? ' on' : '') + (highlightDay && !on ? ' dim' : ''), html: `<span>${n < 99 ? n : '•'}</span>`, iconSize: on ? [34, 34] : [28, 28] })
      L.marker([+d.lat, +d.lon], { icon, title: d.name, alt: d.name, keyboard: true, zIndexOffset: on ? 500 : 0 })
        .bindTooltip(esc(d.name) + (d.day ? ' – ' + esc(d.day) : ''), { direction: 'top', offset: [0, -14] })
        .on('click', () => nav('/luoghi#' + d.id)).addTo(g)
    }
    const focus = highlightDay ? pts.filter((d) => dayNum(d.day) === highlightDay) : []
    const fit = (focus.length ? focus : pts).map((d) => [+d.lat, +d.lon])
    if (fit.length) m.fitBounds(fit, { padding: [36, 36], maxZoom: focus.length ? 10 : 9 })
  }, [sig, legs, highlightDay]) // eslint-disable-line

  useEffect(() => { // full screen: lets one finger move the map on phones
    const m = map.current; if (!m) return
    big || !L.Browser.mobile ? m.dragging.enable() : m.dragging.disable()
    document.body.classList.toggle('noscroll', big)
    setTimeout(() => m.invalidateSize(), 50)
    if (!big) return
    const k = (e) => e.key === 'Escape' && setBig(false)
    addEventListener('keydown', k); return () => { removeEventListener('keydown', k); document.body.classList.remove('noscroll') }
  }, [big])

  return <div className={'tmap' + (big ? ' big' : '')}>
    <div ref={box} className="tmap-box" role="region" aria-label="Mappa del viaggio con le tappe" />
    <button type="button" className="tmap-btn" onClick={() => setBig(!big)}>{big ? 'Chiudi' : 'Schermo intero'}</button>
    {pts.length > 1 && !legs && <p className="tmap-note">Linee tratteggiate: percorso stradale non disponibile</p>}
  </div>
}
