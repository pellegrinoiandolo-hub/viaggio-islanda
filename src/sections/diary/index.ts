import type { Section } from '../../core/types'
import { lines } from '../../core/util'
import { Diary } from './Diary'

export const diary: Section = {
  id: 'diary', space: 'gruppo', order: 2, title: 'Diario', one: 'nota', icon: 'pencil', path: 'diario', page: Diary,
  label: (i) => lines(i.text)[0] || '',
  fields: [{ k: 'text', label: 'Nota', type: 'area' }, { k: 'by', label: 'Scritta da', type: 'member' }],
}
export default diary
