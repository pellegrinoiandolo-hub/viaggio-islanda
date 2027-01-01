import type { Section } from '../../core/types'
import { str } from '../../core/util'

export default {
  id: 'contacts', space: 'guida', order: 2, title: 'Contatti', one: 'contatto', icon: 'phone', path: 'contatti', rows: true,
  label: (i) => str(i.name), sub: (i) => str(i.role) || str(i.addr),
  fields: [{ k: 'name', label: 'Nome', type: 'text', form: true }, { k: 'role', label: 'Cos\'è', type: 'text' }, { k: 'phone', label: 'Telefono', type: 'tel' }, { k: 'email', label: 'Email', type: 'mail' },
    { k: 'addr', label: 'Indirizzo', type: 'text' }, { k: 'notes', label: 'Note', type: 'area' }],
} satisfies Section as Section
