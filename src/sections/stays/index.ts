import type { Section } from '../../core/types'
import { eur, str } from '../../core/util'

export default {
  id: 'stays', space: 'prepara', order: 2, title: 'Alloggi', one: 'alloggio', photos: 'Aggiungi foto', icon: 'bed-double', path: 'alloggi', votes: true, group: 'area', start: () => ({ status: 'Idea' }),
  label: (i) => str(i.name), sub: (i) => [str(i.status), Number(i.price) ? eur(Number(i.price)) : ''].filter(Boolean).join(' · '),
  fields: [{ k: 'name', label: 'Nome', type: 'text', form: true }, { k: 'area', label: 'Zona o base', type: 'text' }, { k: 'type', label: 'Tipo', type: 'select', options: ['Cottage', 'Guesthouse', 'Hotel', 'Ostello', 'Rifugio', 'Camper', 'Campeggio', 'Altro'] },
    { k: 'status', label: 'Stato', type: 'select', options: ['Idea', 'Opzionato', 'Prenotato', 'Scartato'] }, { k: 'nights', label: 'Notti', type: 'num' }, { k: 'price', label: 'Prezzo totale €', type: 'num' }, { k: 'checkin', label: 'Check-in / check-out', type: 'text' },
    { k: 'addr', label: 'Indirizzo', type: 'text' }, { k: 'link', label: 'Link', type: 'url' }, { k: 'notes', label: 'Note', type: 'area' }],
} satisfies Section as Section
