import type { Section } from '../../core/types'
import { Today } from './Today'

export default { id: 'today', space: 'oggi', title: 'Oggi', path: 'oggi', fields: [], label: () => '', page: Today } satisfies Section as Section
