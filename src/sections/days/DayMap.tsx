import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { Layer } from '../../core/types'
import { kv } from '../../core/kv'
import { mapKey, type Stop } from '../../core/plan'
import { calm, point, str } from '../../core/util'
import { Button } from '../../ui/Button'

type P = [number, number]
type Props = { name?: string; stops: Stop[]; gems: Stop[]; legs?: { line: P[]; color?: string; dash?: boolean }[] | null; straight: P[]; color: string; layers?: Layer[] }

/* Mappa di un giorno. Sotto le tessere di OpenStreetMap, in Islanda, c'è la costa disegnata: si vede anche senza rete. */
export default function DayMap({ name = 'Mappa del giorno', stops, gems, legs, straight, color, layers }: Props) {
  const nav = useNavigate(), box = useRef<HTMLDivElement>(null), map = useRef<L.Map | null>(null), tiles = useRef<L.TileLayer | null>(null), [big, setBig] = useState(false)
  const pts: P[] = [...stops, ...gems].map(point).filter((p) => p !== null), key = JSON.stringify([stops.map((s) => [s.id, s.name, point(s), s.n]), gems.map((s) => [s.id, s.name, point(s)])])

  const dots = useMemo(() => JSON.stringify(layers), [layers]) // una lettura porta elenchi nuovi con gli stessi punti: rifarli chiuderebbe il riquadro aperto

  /* Con un numero è una tappa, senza è un punto piccolo. */
  const pin = (g: L.LayerGroup, at: P, name: string, to: string, color?: string, n?: string) => {
    const el = document.createElement('span'); el.textContent = n ?? ''
    const m = L.marker(at, { icon: L.divIcon({ className: n ? 'pin' : 'pin small', html: el, iconSize: n ? [36, 36] : [22, 22] }), title: name, alt: name, keyboard: true, zIndexOffset: n ? 500 : 0 }).on('click', () => nav('../' + to)).addTo(g)
    if (color) m.getElement()!.style.background = color
  }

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
    stops.forEach((s, i) => { if (point(s)) pin(g, point(s)!, str(s.name), 'luoghi/' + s.id, s.color, String(s.n ?? i + 1)) })
    gems.filter(point).forEach((s) => pin(g, point(s)!, str(s.name), 'luoghi/' + s.id, 'var(--gem)'))
    return () => { on = false; stop(); g.remove() }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const g = L.layerGroup().addTo(map.current!), line = (l: P[], dashArray?: string, own = color) => {
      L.polyline(l, { color: '#fff', weight: 9, opacity: .9, interactive: false, dashArray }).addTo(g); L.polyline(l, { color: own, weight: 5, interactive: false, dashArray }).addTo(g)
    }
    if (legs) legs.forEach((l) => line(l.line, l.dash ? '9 9' : undefined, l.color)); else if (straight.length > 1) line(straight, '9 9')
    return () => { g.remove() }
  }, [JSON.stringify(legs), JSON.stringify(straight), color]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { // accendere e spegnere non sposta la mappa. I punti senza scheda sono centinaia: su canvas, con un riquadro che li spiega
    const g = L.layerGroup().addTo(map.current!), many = layers?.some((l) => l.points.some((p) => !p.to)) ? L.canvas({ tolerance: 10 }) : undefined
    layers?.forEach((l) => l.points.forEach((p) => {
      if (p.to) return pin(g, p.at, p.name, p.to, l.color)
      const b = document.createElement('div'), name = document.createElement('b'); name.textContent = p.name; b.append(name, p.note ?? '')
      L.circleMarker(p.at, { renderer: many, radius: 6, color: '#fff', weight: 1.5, fillColor: l.color, fillOpacity: 1 }).bindPopup(b).addTo(g)
    }))
    return () => { g.remove(); many?.remove() }
  }, [dots]) // eslint-disable-line react-hooks/exhaustive-deps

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
    {(legs === null || legs?.some((l) => l.dash)) && <p>Linea tratteggiata: percorso su strada non disponibile.</p>}
  </div>
}
