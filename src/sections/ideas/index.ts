import type { Section } from '../../core/types'
import { lines, str } from '../../core/util'

export const ideas: Section = {
  id: 'ideas', space: 'gruppo', order: 4, title: 'Idee', one: 'idea', icon: 'star', path: 'idee', rows: true, votes: true, start: (me) => (me ? { by: me } : {}),
  label: (i) => lines(i.text)[0] || '', sub: (i) => str(i.by) && 'di ' + str(i.by),
  fields: [{ k: 'text', label: 'Idea', type: 'area' }, { k: 'by', label: 'Proposta da', type: 'member' }],
}
export default ideas
