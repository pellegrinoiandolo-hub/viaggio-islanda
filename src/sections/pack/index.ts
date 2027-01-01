import type { Section } from '../../core/types'
import { str } from '../../core/util'

export default {
  id: 'pack', space: 'prepara', order: 3, title: 'Bagaglio', one: 'oggetto', icon: 'backpack', path: 'bagaglio', rows: true, group: 'cat', who: 'who', start: () => ({ who: 'Tutti' }),
  label: (i) => str(i.item), sub: (i) => str(i.who),
  fields: [{ k: 'done', label: 'Preso', type: 'check' }, { k: 'item', label: 'Cosa', type: 'text', form: true }, { k: 'who', label: 'Di chi', type: 'memall' },
    { k: 'cat', label: 'Categoria', type: 'select', options: ['Abbigliamento', 'Escursioni', 'Documenti', 'Elettronica', 'Salute', 'Gruppo', 'Altro'] }],
} satisfies Section as Section
