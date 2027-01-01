import { inSpace } from '../core/sections'
import type { Section, Space } from '../core/types'
import type { IconName } from '../ui/icons'

export const SPACES: { id: Space; title: string; icon: IconName }[] = [{ id: 'oggi', title: 'Oggi', icon: 'sun' }, { id: 'viaggio', title: 'Viaggio', icon: 'route' },
  { id: 'prepara', title: 'Prepara', icon: 'backpack' }, { id: 'gruppo', title: 'Gruppo', icon: 'users' }, { id: 'guida', title: 'Guida', icon: 'compass' }]
/* L'indirizzo di uno spazio è quello della sua prima sezione. */
export const pathOf = (list: Section[], s: Space) => inSpace(list, s)[0]?.path ?? s
