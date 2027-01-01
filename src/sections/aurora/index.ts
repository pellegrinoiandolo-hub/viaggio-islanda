import { lazy } from 'react'
import type { Section } from '../../core/types'
import { keep } from './sky'

export default { id: 'aurora', space: 'guida', order: 4, title: 'Aurora', path: 'aurora', icon: 'sparkles', special: true, keep, page: lazy(() => import('./Aurora')), label: () => '', fields: [] } satisfies Section as Section
