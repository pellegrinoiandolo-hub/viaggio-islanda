import { useMemo } from 'react'
import { sectionsOf } from '../core/sections'
import { useTrip } from '../core/store'

export function useSections() {
  const { trip } = useTrip()
  return useMemo(() => sectionsOf(trip), [trip])
}
