import type { Section } from '../../core/types'
import { Photos } from './Photos'

export default { id: 'photos', space: 'gruppo', order: 3, title: 'Foto', icon: 'image', path: 'foto', fields: [], label: () => '', page: Photos } satisfies Section as Section
