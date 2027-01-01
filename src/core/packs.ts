import type { Layer } from './types'
import { lines, str } from './util'

/* Un pacchetto: sezioni speciali già scelte, valuta, collegamenti e punti sulla mappa di un luogo. I suoi dati stanno in src/packs/<nome> e si caricano solo se servono. */
type PackLink = [url: string, name: string, what: string]
export type Pack = { title: string; currency: string; sections: string[]; links: PackLink[]; sky?: PackLink[]; layers?(): Promise<Layer[]> }
export const PACKS: Record<string, Pack> = {
  islanda: {
    title: 'Islanda', currency: 'ISK', sections: ['roads', 'aurora'],
    links: [['https://safetravel.is', 'SafeTravel', 'Allerte e piano di viaggio'], ['https://en.vedur.is', 'Vedur', 'Meteo ufficiale'], ['https://www.re.is/highland-bus/', 'Highland Bus', 'Bus per gli altipiani']],
    sky: [['https://en.vedur.is/weather/forecasts/aurora/', 'Vedur: aurora e nuvole', 'Previsione islandese, con la mappa delle nuvole']],
    layers: () => import('../packs/islanda/services').then((m) => m.layers()),
  },
}
/* Il primo viaggio è nato prima dei pacchetti: senza il campo `pack` è comunque quello in Islanda. */
export const packOf = (id: string, d: Record<string, unknown>) => { const p = d.pack == null && id === 'islanda-2027' ? 'islanda' : str(d.pack); return Object.hasOwn(PACKS, p) ? p : '' }
/* `extra` assente: le sezioni del pacchetto. Vuoto: nessuna. */
export const extraOf = (pack: string, d: Record<string, unknown>) => (d.extra == null ? PACKS[pack]?.sections ?? [] : lines(d.extra))
