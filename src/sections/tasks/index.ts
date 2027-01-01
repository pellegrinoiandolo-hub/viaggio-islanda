import type { Section } from '../../core/types'
import { eur, fdate, str } from '../../core/util'
import { Head } from './Head'

export default {
  id: 'tasks', space: 'prepara', order: 1, title: 'Prenotazioni', one: 'cosa da fare', icon: 'check', path: 'prenotazioni', rows: true, who: 'who', Head,
  label: (i) => str(i.text), sub: (i) => [str(i.due) && 'entro ' + fdate(i.due, { day: 'numeric', month: 'long' }), str(i.who)].filter(Boolean).join(' · '), tail: (i) => (Number(i.cost) ? eur(Number(i.cost)) : ''),
  fields: [{ k: 'done', label: 'Fatto', type: 'check' }, { k: 'text', label: 'Cosa', type: 'text', form: true }, { k: 'who', label: 'Chi se ne occupa', type: 'member' }, { k: 'due', label: 'Entro il', type: 'date' },
    { k: 'cost', label: 'Costo previsto €', type: 'num' }, { k: 'link', label: 'Link', type: 'url' }, { k: 'notes', label: 'Note', type: 'area' }],
} satisfies Section as Section
