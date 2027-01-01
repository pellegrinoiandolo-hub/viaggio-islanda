import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { COAST } from '../lib/coast.js'
import { calm, dayNum } from '../lib/util.js'
import { POI } from '../lib/poi.js'

const LS = { get: (k) => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } }
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

/* Drops points closer than about 150 m to the last one kept: the line looks the same and takes far less room on the phone. */
function thin(l) {
  const out = l.slice(0, 1)
  for (let i = 1; i < l.length; i++) {
    const p = l[i], q = out[out.length - 1]
    if (i === l.length - 1 || Math.abs(p[0] - q[0]) > 0.0013 || Math.abs(p[1] - q[1]) > 0.003) out.push(p)
  }
  return out
}

/* Driving route through the points, one geometry per leg, from the public OSRM server. The last few routes stay on the device. */
async function road(pts) {
  const coords = pts.map((p) => (+p.lon).toFixed(4) + ',' + (+p.lat).toFixed(4)).join(';')
  const key = 'isl-route', c = LS.get(key)
  const all = c && !c.coords && typeof c === 'object' ? c : {}
  if (all[coords]) return all[coords]
  const r = await fetch('https://router.project-osrm.org/route/v1/driving/' + coords + '?overview=false&steps=true&geometries=geojson')
  if (!r.ok) throw new Error('route ' + r.status)
  const j = await r.json()
  if (j.code !== 'Ok') throw new Error(j.code)
  const legs = j.routes[0].legs.map((l) => thin(l.steps.flatMap((s) => s.geometry.coordinates).map(([x, y]) => [+y.toFixed(4), +x.toFixed(4)])))
  const keep = Object.keys(all).slice(-3)
  LS.set(key, { ...Object.fromEntries(keep.map((k) => [k, all[k]])), [coords]: legs })
  return legs
}

/* Supermarkets, fuel, pools and toilets in the south of Iceland, from OpenStreetMap through Overpass. Kept for 30 days. */
const BOX = '(63.2,-23.1,64.75,-15.6)'
async function services() {
  const c = LS.get('isl-poi')
  if (c?.v === 1 && Date.now() - c.t < 30 * 864e5) return c.list
  const q = `[out:json][timeout:40];(nwr["shop"="supermarket"]${BOX};nwr["amenity"="fuel"]${BOX};nwr["leisure"="swimming_pool"]["name"]["access"!~"private|customers"]${BOX};nwr["amenity"="public_bath"]${BOX};nwr["amenity"="toilets"]["access"!~"private|customers"]${BOX};);out center tags;`
  const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })
  if (!r.ok) throw new Error('overpass ' + r.status)
  const j = await r.json()
  const list = (j.elements || []).map((e) => {
    const g = e.tags || {}, lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon
    const k = g.shop === 'supermarket' ? 'shop' : g.amenity === 'fuel' ? 'fuel' : g.amenity === 'toilets' ? 'wc' : 'pool'
    return lat == null ? null : [k, +lat.toFixed(5), +lon.toFixed(5), g.name || g.brand || '', g.opening_hours || '', g.fee === 'yes' ? 1 : 0]
  }).filter(Boolean)
  LS.set('isl-poi', { v: 1, t: Date.now(), list })
  return list
}

const ok = (d) => d.lat != null && d.lon != null && d.lat !== '' && d.lon !== '' && isFinite(+d.lat) && isFinite(+d.lon)
const ll = (d) => [+d.lat, +d.lon]

/* places: all places; the route joins those with a day, in day order (chicche and places without a day stay off it).
   variant: list of places to route through instead. show: which extra layers are on. */
export default function TripMap({ places = [], hikes = [], highlightDay, variant, show = {}, tall }) {
  const nav = useNavigate(), box = useRef(null), map = useRef(null), layer = useRef(null), poiLayer = useRef(null), drawn = useRef('')
  const [big, setBig] = useState(false), [legs, setLegs] = useState(null), [poi, setPoi] = useState(null), [poiErr, setPoiErr] = useState(false)
  const { gems = true, extra = true, trails = false, poi: kinds = [] } = show
  const valid = places.filter(ok)
  const main = valid.filter((d) => !d.gem && dayNum(d.day) < 99).sort((a, b) => dayNum(a.day) - dayNum(b.day) || a.o - b.o)
  const route = variant ? variant.filter(ok) : main
  const sig = route.map((p) => p.id + p.lat + p.lon + p.day).join('|')
  const onRoute = new Set(route.map((p) => p.id))
  const others = valid.filter((d) => !onRoute.has(d.id) && (d.gem ? gems : extra))
  const tr = trails ? hikes.filter(ok) : []
  const osig = others.map((p) => p.id + p.lat + p.lon + p.day + (p.gem ? 'g' : '')).join('|') + '#' + tr.map((h) => h.id + h.lat + h.lon).join('|')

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
    if (route.length < 2) { setLegs(null); return }
    let alive = true
    setLegs(null)
    road(route).then((l) => alive && setLegs(l)).catch(() => alive && setLegs(null))
    return () => { alive = false }
  }, [sig]) // eslint-disable-line

  useEffect(() => {
    if (!kinds.length || poi) return
    let alive = true
    setPoiErr(false)
    services().then((l) => alive && setPoi(l)).catch(() => alive && setPoiErr(true))
    return () => { alive = false }
  }, [kinds.length > 0]) // eslint-disable-line

  useEffect(() => { // markers and route
    const m = map.current; if (!m) return
    layer.current?.remove()
    const g = L.layerGroup().addTo(m); layer.current = g
    const lit = (d) => highlightDay && dayNum(d.day) === highlightDay
    // the road unrolls in travel order when the route or the day changes, not when a layer is switched on
    const key = sig + highlightDay, fresh = legs && drawn.current !== key, moving = []
    if (legs) drawn.current = key
    for (let i = 1; i < route.length; i++) {
      const on = !variant && lit(route[i])
      const line = legs?.[i - 1] || [ll(route[i - 1]), ll(route[i])]
      const leg = L.polyline(line, { color: on ? '#B23A26' : variant ? '#20546B' : '#5B4BA6', weight: on ? 5 : 4, opacity: highlightDay && !on ? 0.45 : 0.9, dashArray: legs ? null : '8 7', interactive: false }).addTo(g)
      if (fresh && (on || !highlightDay || variant)) moving.push(leg.getElement())
    }
    const step = Math.min(900 / moving.length, 300)
    moving.forEach((p, i) => { p.setAttribute('pathLength', 1); p.style.cssText += `--t:${step}ms;--d:${i * step}ms`; p.classList.add('leg') })
    const pin = (d, cls, html, size, to, tip) => {
      const icon = L.divIcon({ className: 'pin ' + cls, html, iconSize: [size, size] })
      L.marker(ll(d), { icon, title: d.name, alt: d.name, keyboard: true, zIndexOffset: cls.includes('on') ? 500 : cls.includes('gem') ? 100 : 0 })
        .bindTooltip(tip, { direction: 'top', offset: [0, -12] }).on('click', () => nav(to)).addTo(g)
    }
    route.forEach((d, i) => {
      const n = dayNum(d.day), on = !variant && lit(d)
      const label = variant ? i + 1 : n < 99 ? n : '•'
      pin(d, (on ? 'on' : highlightDay && !variant ? 'dim' : '') + (variant ? ' var' : ''), `<span>${label}</span>`, on ? 34 : 28, '/luoghi#' + d.id, esc(d.name) + (d.day ? ' – ' + esc(d.day) : ''))
    })
    for (const d of others) {
      const on = lit(d)
      pin(d, (d.gem ? 'gem' : 'off') + (on ? ' on' : highlightDay ? ' dim' : ''), '<span></span>', d.gem ? 20 : 16, '/luoghi#' + d.id,
        (d.gem ? 'Chicca: ' : '') + esc(d.name) + (d.day ? ' – ' + esc(d.day) : ''))
    }
    for (const h of tr) pin(h, 'trail', '<span></span>', 20, '/escursioni#' + h.id, 'Sentiero: ' + esc(h.name) + (h.day ? ' – ' + esc(h.day) : ''))
  }, [sig, osig, legs, highlightDay]) // eslint-disable-line

  useEffect(() => { // services, drawn on canvas: there are hundreds
    const m = map.current; if (!m) return
    poiLayer.current?.remove(); poiLayer.current = null
    if (!poi || !kinds.length) return
    const r = L.canvas({ padding: 0.3 }), g = L.layerGroup().addTo(m); poiLayer.current = g
    for (const [k, lat, lon, name, hours, fee] of poi) {
      if (!kinds.includes(k)) continue
      const P = POI[k]
      L.circleMarker([lat, lon], { renderer: r, radius: 5, color: '#fff', weight: 1.5, fillColor: P.color, fillOpacity: 1 })
        .bindPopup(`<b>${esc(name || P.one)}</b><br>${esc(P.one)}${hours ? '<br>' + esc(hours) : ''}${fee ? '<br>A pagamento' : ''}<br><a href="https://www.google.com/maps/search/?api=1&query=${lat},${lon}" target="_blank" rel="noopener noreferrer">Portami qui</a>`)
        .addTo(g)
    }
  }, [poi, kinds.join()]) // eslint-disable-line

  useEffect(() => { // frame the route, or the highlighted day
    const m = map.current; if (!m) return
    const focus = highlightDay && !variant ? valid.filter((d) => dayNum(d.day) === highlightDay && (onRoute.has(d.id) || d.gem)) : []
    const fit = (focus.length ? focus : route.length ? route : valid).map(ll)
    if (fit.length) m.fitBounds(fit, { padding: [36, 36], maxZoom: focus.length ? 10 : 9, ...(calm() && { animate: false }) })
  }, [sig, highlightDay]) // eslint-disable-line

  useEffect(() => { // full screen: lets one finger move the map on phones
    const m = map.current; if (!m) return
    big || !L.Browser.mobile ? m.dragging.enable() : m.dragging.disable()
    document.body.classList.toggle('noscroll', big)
    setTimeout(() => m.invalidateSize(), 50)
    if (!big) return
    const k = (e) => e.key === 'Escape' && setBig(false)
    addEventListener('keydown', k); return () => { removeEventListener('keydown', k); document.body.classList.remove('noscroll') }
  }, [big])

  return <div className={'tmap' + (big ? ' big' : '') + (tall ? ' tall' : '')}>
    <div ref={box} className="tmap-box" role="region" aria-label="Mappa del viaggio con le tappe" />
    <button type="button" className="tmap-btn" onClick={() => setBig(!big)}>{big ? 'Chiudi' : 'Schermo intero'}</button>
    {(route.length > 1 && !legs || poiErr) && <p className="tmap-note">{route.length > 1 && !legs ? 'Linee tratteggiate: percorso stradale non disponibile. ' : ''}{poiErr ? 'Servizi non disponibili senza rete.' : ''}</p>}
  </div>
}
