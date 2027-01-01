import type { Section } from '../../core/types'
import { Ready } from './Ready'

export default { id: 'ready', space: 'prepara', order: 9, title: 'Pronti', path: 'pronti', icon: 'check', page: Ready, label: () => '', fields: [] } satisfies Section as Section
