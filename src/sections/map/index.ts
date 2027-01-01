import { lazy } from 'react'
import type { Section } from '../../core/types'

export default { id: 'map', space: 'viaggio', order: 1.5, title: 'Mappa', path: 'mappa', icon: 'map', page: lazy(() => import('./TripMap')), label: () => '', fields: [] } satisfies Section as Section
