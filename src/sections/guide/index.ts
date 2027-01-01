import type { Section } from '../../core/types'
import { lines, str } from '../../core/util'
import { Head } from './Head'

export default {
  id: 'guide', space: 'guida', order: 1, title: 'Consigli', one: 'consiglio', icon: 'book-open', path: 'consigli', rows: true, Head,
  label: (i) => str(i.title), sub: (i) => { const l = lines(i.body)[0] ?? ''; return l.length > 90 ? l.slice(0, 88) + '…' : l },
  fields: [{ k: 'title', label: 'Titolo', type: 'text', form: true }, { k: 'body', label: 'Punti', type: 'area', list: true }],
} satisfies Section as Section
