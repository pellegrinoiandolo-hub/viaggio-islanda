import type { Section } from '../../core/types'
import { str } from '../../core/util'

export default {
  id: 'places', space: 'viaggio', order: 2, title: 'Luoghi', one: 'luogo', photos: 'Aggiungi foto', icon: 'map-pin', path: 'luoghi',
  label: (i) => str(i.name), sub: (i) => str(i.at) || str(i.time),
  fields: [
    { k: 'name', label: 'Nome', type: 'text', form: true }, { k: 'area', label: 'Zona', type: 'text' }, { k: 'day', label: 'Giorno', type: 'text' },
    { k: 'at', label: 'Orario previsto', type: 'time' }, { k: 'time', label: 'Tempo da dedicare', type: 'text' }, { k: 'best', label: 'Momento migliore', type: 'text' }, { k: 'parking', label: 'Parcheggio o ingresso', type: 'text' },
    { k: 'gem', label: 'Chicca, deviazione facoltativa', type: 'check' }, { k: 'seen', label: 'Visto', type: 'check' },
    { k: 'desc', label: 'Descrizione', type: 'area' }, { k: 'tips', label: 'Consigli', type: 'area', list: true }, { k: 'more', label: 'Approfondimento', type: 'area', fold: true },
    { k: 'lat', label: 'Latitudine', type: 'num', min: -90, max: 90, form: true }, { k: 'lon', label: 'Longitudine', type: 'num', min: -180, max: 180, form: true },
    { k: 'img', label: 'Foto di copertina (file img/…)', type: 'text', form: true }, { k: 'credit', label: 'Fonte della foto', type: 'url', form: true },
    { k: 'link', label: 'Sito ufficiale', type: 'url' }, { k: 'src', label: 'Fonte delle informazioni', type: 'url' }],
} satisfies Section as Section
