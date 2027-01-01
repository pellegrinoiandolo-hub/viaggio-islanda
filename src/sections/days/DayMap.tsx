import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { kv } from '../../core/kv'
import { mapKey, type Stop } from '../../core/plan'
import { calm, point, str } from '../../core/util'
import { Button } from '../../ui/Button'

type P = [number, number]
type Props = { name?: string; stops: Stop[]; gems: Stop[]; legs?: { line: P[] }[] | null; straight: P[]; color: string }

/* Mappa di un giorno. Sotto le tessere di OpenStreetMap, in Islanda, c'è la costa disegnata: si vede anche senza rete. */
export default function DayMap({ name = 'Mappa del giorno', stops, gems, legs, straight, color }: Props) {
  const nav = useNavigate(), box = useRef<HTMLDivElement>(null), map = useRef<L.Map | null>(null), tiles = useRef<L.TileLayer | null>(null), [big, setBig] = useState(false)
  const pts: P[] = [...stops, ...gems].map(point).filter((p) => p !== null), key = JSON.stringify([stops.map((s) => [s.id, s.name, point(s)]), gems.map((s) => [s.id, s.name, point(s)])])

  useEffect(() => {
    const m = L.map(box.current!, { scrollWheelZoom: false, dragging: !L.Browser.mobile, zoomSnap: 0.5 })
    map.current = m
    m.attributionControl.setPrefix(false)
    m.createPane('coast').style.zIndex = '150'
    tiles.current = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 17, crossOrigin: true, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m)
    m.on('click focus', () => m.scrollWheelZoom.enable())
    return () => { m.remove(); map.current = null }
  }, [])

  useEffect(() => {
    const m = map.current!, g = L.layerGroup().addTo(m)
    let on = true
    const seen: string[] = [], tile = (e: L.TileEvent) => seen.push((e.tile as HTMLImageElement).src), lost = () => seen.push('') // '': manca
    const done = () => { stop(); if (!seen.includes('')) kv.set(mapKey([...stops, ...gems]), seen) }, stop = () => tiles.current?.off({ tileload: tile, tileerror: lost, load: done })
    tiles.current!.on({ tileload: tile, tileerror: lost, load: done })
    m.fitBounds(pts.length > 1 ? pts : [...pts, ...straight], { padding: [44, 44], maxZoom: 11, animate: !calm() })
    if (pts.some(([a, b]) => a > 62.5 && a < 67.5 && b > -25.5 && b < -12.5)) import('../../packs/islanda/coast').then(({ COAST }) => {
      if (on) L.polygon((COAST as P[]).map(([x, y]) => [y, x] as P), { pane: 'coast', color: '#8fa889', weight: 1, fillColor: '#d9e6d0', fillOpacity: 1, interactive: false }).addTo(g)
    })
    const pin = (s: Stop, cls: string, text: string) => {
      const el = document.createElement('span'); el.textContent = text
      L.marker(point(s)!, { icon: L.divIcon({ className: 'pin ' + cls, html: el, iconSize: cls ? [22, 22] : [36, 36] }), title: str(s.name), alt: str(s.name), keyboard: true, zIndexOffset: cls ? 0 : 500 }).on('click', () => nav('../luoghi/' + s.id)).addTo(g)
    }
    stops.forEach((s, i) => { if (point(s)) pin(s, '', String(i + 1)) })
    gems.filter(point).forEach((s) => pin(s, 'gem', ''))
    return () => { on = false; stop(); g.remove() }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const g = L.layerGroup().addTo(map.current!), line = (l: P[], dashArray?: string) => {
      L.polyline(l, { color: '#fff', weight: 9, opacity: .9, interactive: false, dashArray }).addTo(g); L.polyline(l, { color, weight: 5, interactive: false, dashArray }).addTo(g)
    }
    if (legs) legs.forEach((l) => line(l.line)); else if (straight.length > 1) line(straight, '9 9')
    return () => { g.remove() }
  }, [legs, JSON.stringify(straight), color]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { // a tutto schermo un dito sposta la mappa; prima farebbe da trappola a chi scorre la pagina
    const m = map.current!
    big || !L.Browser.mobile ? m.dragging.enable() : m.dragging.disable()
    document.body.classList.toggle('still', big); m.invalidateSize()
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setBig(false) }
    addEventListener('keydown', esc)
    return () => { removeEventListener('keydown', esc); document.body.classList.remove('still') }
  }, [big])

  return <div className="map" data-big={big ? '' : undefined} style={{ '--t': color } as React.CSSProperties}>
    <div ref={box} role="region" aria-label={name} />
    <Button onClick={() => setBig(!big)}>{big ? 'Chiudi' : 'Schermo intero'}</Button>
    {legs === null && <p>Linea tratteggiata: percorso su strada non disponibile.</p>}
  </div>
}
