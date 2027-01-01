import type { Space } from '../core/types'
import { Icon } from '../ui/Icon'
import { SPACES } from './spaces'

const SITE = import.meta.env.VITE_VERCEL_PROJECT_PRODUCTION_URL // lo mette Vercel
const WHAT: Partial<Record<Space, string>> = { prepara: 'Prenotazioni, alloggi, bagaglio e acquisti', gruppo: 'Spese, idee, diario e foto', guida: 'Consigli, contatti, strade e aurora' }
export const Later = ({ space }: { space: Space }) => <div className="body">
  <h1>{SPACES.find((s) => s.id === space)!.title}</h1>
  <p>{WHAT[space]} arrivano nella prossima tappa. Per ora si usano dal sito attuale: i dati sono gli stessi.</p>
  {SITE && <a className="btn main" href={'https://' + SITE} target="_blank" rel="noopener noreferrer">Apri il sito attuale<Icon name="external-link" size={18} /></a>}
</div>
