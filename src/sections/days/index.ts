import type { Section } from '../../core/types'
import { str } from '../../core/util'
import { Viaggio } from './Viaggio'

export const days: Section = {
  id: 'days', space: 'viaggio', order: 1, title: 'Giorni', one: 'giorno', icon: 'route', path: 'viaggio', page: Viaggio,
  label: (i) => str(i.title), link: (i, col) => 'viaggio?g=' + (col('days').findIndex((d) => d.id === i.id) + 1),
  fields: [{ k: 'title', label: 'Titolo del giorno', type: 'text' }, { k: 'date', label: 'Data', type: 'date' }, { k: 'base', label: 'Dove si dorme', type: 'text' }, { k: 'drive', label: 'Guida', type: 'text' },
    { k: 'stops', label: 'Programma (una riga per punto)', type: 'area' }, { k: 'notes', label: 'Note', type: 'area' }],
}
export default days
