import { lazy } from 'react'
import { daysTo } from '../../../core/time'
import type { Section } from '../../../core/types'
import { longTime, today } from '../../../core/util'
import { loadRoads, savedRoads } from './data'

export default {
  id: 'roads', space: 'guida', order: 3, title: 'Strade', path: 'strade', icon: 'car', special: 'islanda', page: lazy(() => import('./Roads')), label: () => '', fields: [],
  keep: { // lo stato di oggi serve da pochi giorni prima di partire fino al rientro
    async check({ trip: { start, end } }) {
      if (!start || !end || daysTo(start, today()) > 3 || end < today()) return { name: 'Strade', ok: null, text: 'Da scaricare dai tre giorni prima della partenza' }
      const had = await savedRoads()
      return { name: 'Strade', ok: !!had && Date.now() - had.at < 864e5, text: had ? 'Copia di ' + longTime(had.at) : 'Ancora nessuna copia' }
    },
    get: loadRoads,
  },
} satisfies Section as Section
