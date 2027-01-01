import { ICONS, type IconName } from '../ui/icons'
import type { FieldDef, Item, Section, Space } from './types'
import { lines, str } from './util'

/* Ciò che una sezione del gruppo può avere. Togliere un campo lo nasconde, i dati restano. */
export const HAS = { photo: 'Foto', place: 'Posizione', votes: 'Voti', price: 'Prezzo', done: 'Da spuntare', day: 'Giorno', link: 'Link', notes: 'Note' } as const
type Has = keyof typeof HAS
const FIELDS: Partial<Record<Has, FieldDef[]>> = {
  done: [{ k: 'done', label: 'Fatto', type: 'check' }], day: [{ k: 'day', label: 'Giorno', type: 'text' }], price: [{ k: 'price', label: 'Prezzo', type: 'text' }], notes: [{ k: 'notes', label: 'Note', type: 'area' }], link: [{ k: 'link', label: 'Link', type: 'url' }],
  place: [{ k: 'lat', label: 'Latitudine', type: 'num', min: -90, max: 90, form: true }, { k: 'lon', label: 'Longitudine', type: 'num', min: -180, max: 180, form: true }],
}
const SPACES: Space[] = ['viaggio', 'prepara', 'gruppo', 'guida']
/* Una voce `sections/<id>` diventa una sezione come quelle nel codice; le sue voci hanno `col` = x-<id>. */
export function fromItem(i: Item): Section {
  const has = lines(i.has), on = (k: Has) => has.includes(k), id = 'x-' + i.id, price = on('price')
  return {
    id, path: id, order: 50 + i.o, title: str(i.title), one: str(i.one) || undefined, icon: Object.hasOwn(ICONS, str(i.icon)) ? str(i.icon) as IconName : 'star', space: SPACES.find((s) => s === i.space) ?? 'guida',
    fields: [{ k: 'name', label: 'Nome', type: 'text', form: true }, ...(Object.keys(FIELDS) as Has[]).filter(on).flatMap((k) => FIELDS[k]!)],
    votes: on('votes') || undefined, photos: on('photo') ? 'Aggiungi foto' : undefined, rows: on('done') || !on('photo') || undefined,
    label: (x) => str(x.name), sub: (x) => (price ? str(x.price) : ''),
  }
}
