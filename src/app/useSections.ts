import { useMemo } from 'react'
import { sectionsOf } from '../core/sections'
import { useTrip } from '../core/store'

export function useSections() {
  const { trip, col } = useTrip(), made = col('sections')
  return useMemo(() => sectionsOf(trip, made), [trip, made])
}
