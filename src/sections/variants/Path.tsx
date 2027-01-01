import { lazy, Suspense, useEffect, useState } from 'react'
import { DAY_COLORS, mapsRoute, variantStops } from '../../core/plan'
import { road } from '../../core/route'
import { useTrip } from '../../core/store'
import type { Item } from '../../core/types'
import { point } from '../../core/util'
import { Icon } from '../../ui/Icon'
import '../days/viaggio.css'

const DayMap = lazy(() => import('../days/DayMap'))
/* Il percorso di una variante, dai nomi dei luoghi scritti nelle sue tappe. */
export function Path({ i }: { i: Item }) {
  const stops = variantStops(i, useTrip().col('places')), pts = stops.map((s) => point(s)!), key = JSON.stringify(pts), [got, setGot] = useState<{ key: string; legs: Awaited<ReturnType<typeof road>> }>()
  useEffect(() => { let on = true; road(JSON.parse(key)).then((legs) => { if (on) setGot({ key, legs }) }); return () => { on = false } }, [key])
  if (!stops.length) return null
  return <><Suspense fallback={<div className="map" />}><DayMap name="Mappa della variante" stops={stops} gems={[]} legs={got?.key === key ? got.legs : undefined} straight={pts} color={DAY_COLORS[3]!} /></Suspense>
    {pts.length > 1 && <div className="body"><a className="btn quiet" href={mapsRoute(pts)} target="_blank" rel="noopener noreferrer"><Icon name="external-link" size={18} />Apri il percorso in Google Maps</a></div>}</>
}
