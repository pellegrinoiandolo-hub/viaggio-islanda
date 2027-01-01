import type { Section } from '../../core/types'
import { str } from '../../core/util'

export default {
  id: 'hikes', space: 'viaggio', order: 3, title: 'Escursioni', one: 'escursione', photos: 'Aggiungi foto', icon: 'footprints', path: 'escursioni', votes: true,
  label: (i) => str(i.name), sub: (i) => [str(i.km) && str(i.km).replace('.', ',') + ' km', str(i.hours), str(i.level)].filter(Boolean).join(' · '),
  fields: [
    { k: 'name', label: 'Nome', type: 'text', form: true }, { k: 'area', label: 'Zona', type: 'text' }, { k: 'day', label: 'Giorno', type: 'text' }, { k: 'level', label: 'Difficoltà', type: 'select', options: ['Facile', 'Media', 'Impegnativa'] },
    { k: 'km', label: 'Km', type: 'num' }, { k: 'gain', label: 'Dislivello (m)', type: 'num' }, { k: 'hours', label: 'Durata', type: 'text' }, { k: 'start', label: 'Partenza', type: 'text' }, { k: 'need', label: 'Serve (bus, guida, prenotazione)', type: 'text' },
    { k: 'safety', label: 'Sicurezza', type: 'area', list: true }, { k: 'notes', label: 'Note', type: 'area' }, { k: 'more', label: 'Approfondimento', type: 'area', fold: true },
    { k: 'lat', label: 'Latitudine della partenza', type: 'num', min: -90, max: 90, form: true }, { k: 'lon', label: 'Longitudine della partenza', type: 'num', min: -180, max: 180, form: true },
    { k: 'img', label: 'Foto di copertina (file img/…)', type: 'text', form: true }, { k: 'credit', label: 'Fonte della foto', type: 'url', form: true }, { k: 'link', label: 'Dettagli del sentiero', type: 'url' }],
} satisfies Section as Section
