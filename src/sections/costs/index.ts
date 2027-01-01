import { price } from '../../core/costs'
import type { Section } from '../../core/types'
import { str, today } from '../../core/util'
import { Head } from './Head'

export const costs: Section = {
  id: 'costs', space: 'gruppo', order: 1, title: 'Spese', one: 'spesa', photos: 'Aggiungi lo scontrino', icon: 'wallet', path: 'spese', rows: true, group: 'date', Head,
  start: (me) => ({ cur: 'EUR', date: today(), ...(me && { payer: me }) }),
  label: (i) => str(i.desc), sub: (i) => [str(i.payer), str(i.cat)].filter(Boolean).join(' · '), tail: price,
  fields: [{ k: 'desc', label: 'Descrizione', type: 'text', form: true }, { k: 'amount', label: 'Importo', type: 'num', min: 0 }, { k: 'cur', label: 'Valuta', type: 'cur' }, { k: 'payer', label: 'Pagato da', type: 'member' },
    { k: 'cat', label: 'Categoria', type: 'select', options: ['Voli', 'Auto', 'Carburante', 'Parcheggi', 'Alloggi', 'Escursioni', 'Terme', 'Cibo', 'Altro'] }, { k: 'date', label: 'Data', type: 'date' }, { k: 'split', label: 'Diviso tra (nessuno = tutti)', type: 'memset' }],
}
export default costs
