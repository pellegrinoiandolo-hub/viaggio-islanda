import type { Section } from '../../core/types'
import { str } from '../../core/util'
import { Path } from './Path'

export default {
  id: 'variants', space: 'viaggio', order: 4, title: 'Varianti', one: 'variante', icon: 'arrow-left-right', path: 'varianti', rows: true, votes: true, More: Path,
  label: (i) => str(i.name), sub: (i) => str(i.when),
  fields: [{ k: 'name', label: 'Nome', type: 'text', form: true }, { k: 'swap', label: 'Cambia', type: 'text' }, { k: 'when', label: 'Quando sceglierla', type: 'text' }, { k: 'plan', label: 'Programma', type: 'area', list: true },
    { k: 'pros', label: 'A favore', type: 'area', list: true }, { k: 'cons', label: 'Contro', type: 'area', list: true }, { k: 'stops', label: 'Tappe sulla mappa (nomi dei luoghi, uno per riga)', type: 'area', form: true }, { k: 'src', label: 'Fonte', type: 'url' }],
} satisfies Section as Section
