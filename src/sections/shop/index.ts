import type { Section } from '../../core/types'
import { str } from '../../core/util'

export default {
  id: 'shop', space: 'prepara', order: 4, title: 'Acquisti', one: 'acquisto', icon: 'check', path: 'acquisti', rows: true, votes: true, group: 'cat', who: 'who', start: () => ({ who: 'Tutti', cat: 'Prima di partire' }),
  label: (i) => str(i.item), sub: (i) => [str(i.price), str(i.where), str(i.who) !== 'Tutti' && str(i.who)].filter(Boolean).join(' · '),
  fields: [{ k: 'done', label: 'Preso', type: 'check' }, { k: 'item', label: 'Cosa', type: 'text', form: true }, { k: 'cat', label: 'Categoria', type: 'select', options: ['Prima di partire', 'Al supermercato', 'Da assaggiare', 'Ricordi', 'Duty free e tax free'] },
    { k: 'where', label: 'Dove', type: 'text' }, { k: 'price', label: 'Prezzo indicativo', type: 'text' }, { k: 'who', label: 'Per chi', type: 'memall' }, { k: 'why', label: 'Perché, e a cosa stare attenti', type: 'area' }, { k: 'link', label: 'Link', type: 'url' }],
} satisfies Section as Section
