import { kv } from '../../../core/kv'

/* Stato delle strade dall'ente islandese (Vegagerðin, CC BY 4.0). Il suo server non si lascia leggere da altri siti: /dati/strade è inoltrato da Vercel (vercel.json). */
/* [id del tratto, numero della strada, nome], nell'ordine in cui si percorrono. */
export const ROADS: [title: string, hint: string, list: [id: number, num: string, name: string][]][] = [
  ['Landmannalaugar', 'Sono piste di montagna: aprono di solito tra metà giugno e luglio. Serve un 4×4.', [
    [902090037, '32', 'Skeiðavegur – Árnes'], [902100037, '32', 'Árnes – Búrfell'], [902110037, '32', 'Búrfell – Landvegur'], [126060037, '26', 'Landmannaleið – Þjórsárdalur'], [226070037, '26', 'Þjórsárdalur – Hrauneyjar'], [913040037, 'F208', 'Sigalda – Landmannaleið'], [1320850037, 'F208', 'Landmannaleið – bivio Landmannalaugar'],
    [1302240037, 'F224', 'Ultimo tratto per Landmannalaugar'], [913030037, 'F208', 'Landmannalaugar – Eldgjá'], [913020037, 'F208', 'Eldgjá – Búland'],
    [913060037, 'F225', 'Landmannaleið a ovest dell\'Hekla'], [913760037, 'F225', 'Hekla – Landmannahellir'], [1322530037, 'F225', 'Helliskvísl – Landmannahellir'], [913750037, 'F225', 'Landmannahellir – F208']]],
  ['Þórsmörk', 'Gli ultimi tratti hanno guadi profondi: con un\'auto a noleggio si va in bus.', [
    [901190037, '249', 'Hringvegur – Seljalandsfoss'], [901200037, '249', 'Seljalandsfoss – Merkurvegur'], [124930037, '249', 'Merkurvegur – Stóra-Mörk'], [124940037, '249', 'Stóra-Mörk – Nauthúsagil'],
    [913100037, 'F249', 'Nauthúsagil – Jökultungur'], [913110037, 'F249', 'Jökultungur – Básar']]],
  ['Strada 1, da Reykjavík a Jökulsárlón', '', [
    [1410010037, '1', 'Rauðavatn – Nesjavallaleið'], [903010037, '1', 'Nesjavallaleið – Geirland'], [253020037, '1', 'Fossvellir – Þrengslavegur, prima carreggiata'], [902010037, '1', 'Fossvellir – Þrengslavegur, seconda carreggiata'], [252090037, '1', 'Passo di Hellisheiði, prima carreggiata'], [902020037, '1', 'Passo di Hellisheiði, seconda carreggiata'],
    [902030037, '1', 'Hveragerði – Selfoss'], [902040037, '1', 'Selfoss – Þjórsá'], [901130037, '1', 'Þjórsá – Hella'], [901230037, '1', 'Hella – Hvolsvöllur'], [901220037, '1', 'Hvolsvöllur – Markarfljót'],
    [901210037, '1', 'Markarfljót – Steinar'], [901050037, '1', 'Steinar – Dyrhólavegur'], [901040037, '1', 'Reynisfjall, prima di Vík'], [901030037, '1', 'Mýrdalssandur'], [801040037, '1', 'Skálm – Skaftártunguvegur'],
    [901020037, '1', 'Eldhraun'], [901010037, '1', 'Síða, Kirkjubæjarklaustur'], [912090037, '1', 'Skeiðarársandur'], [812090037, '1', 'Freysnes – Fagurhólsmýri'], [912080037, '1', 'Fagurhólsmýri – Kvísker'], [912070037, '1', 'Breiðamerkursandur, Jökulsárlón']]],
  ['Circolo d\'Oro', '', [
    [903040037, '36', 'Mosfellsdalur'], [903050037, '36', 'Mosfellsheiði'], [903070037, '36', 'Grafningsvegur – Þingvellir'], [902220037, '36', 'Þingvellir – Lyngdalsheiði'], [902210037, '36', 'Lyngdalsheiði – Írafoss'], [902200037, '36', 'Írafoss – Biskupstungnabraut'],
    [902250037, '365', 'Lyngdalsheiði'], [902280037, '37', 'Svínavatn – Laugarvatn'], [902290037, '37', 'Laugarvatn – Múli'], [902170037, '35', 'Laugarvatnsvegur – Múli'], [902180037, '35', 'Múli – Gullfoss'], [902160037, '35', 'Hringvegur – Laugarvatnsvegur'],
    [902070037, '30', 'Biskupstungnabraut – Flúðir'], [902060037, '30', 'Flúðir – Þjórsárdalsvegur'], [902050037, '30', 'Þjórsárdalsvegur – Hringvegur']]],
  ['Deviazioni sulla costa sud', '', [
    [913870037, '221', 'Sólheimajökull'], [901410037, '218', 'Dyrhólaey'], [121820037, '218', 'Dyrhólaey, faro'], [901100037, '215', 'Reynisfjara']]],
]

export type Level = 0 | 1 | 2 | null
export type Road = { name: string; code: string | null; en: string; extra: string | null; notes: string[] }
// 0 libera, 1 attenzione, 2 chiusa, null non si sa
const STATE: Record<string, [string, Level]> = {
  GREIDFAERT: ['Libera', 0], HALKUBLETTIR: ['Ghiaccio a tratti', 1], HALKA: ['Ghiaccio', 1], SNJOTHEKJA: ['Neve sulla strada', 1], THAEFINGUR: ['Neve, guida difficile', 1], FLUGHALT: ['Ghiaccio molto scivoloso', 1], THUNGFAERT: ['Neve alta, guida molto difficile', 1],
  OFAERT_ANNAD: ['Impraticabile', 2], OFAERT_VEDUR: ['Impraticabile per maltempo', 2], LOKAD: ['Chiusa', 2], OTHEKKT: ['Nessuna informazione', null], EKKI_I_THJONUSTU: ['Nessuna informazione', null],
}
const EXTRA: Record<string, string> = { ELJAGANGUR: 'rovesci di neve', SKAFRENNINGUR: 'neve spostata dal vento', SNJOKOMA: 'nevica', MOKSTUR: 'spazzaneve al lavoro', OVEDUR: 'tempesta', STORHRID: 'bufera' }

/* In italiano. Un codice mai visto mostra le parole ufficiali in inglese e non è mai «Libera». */
export function roadState(r?: Road): { text: string; level: Level } {
  const en = r?.en || ''
  if (!r || (!r.code && !en)) return { text: 'Nessuna informazione', level: null }
  const s: [string, Level] = (r.code && STATE[r.code]) || [en || 'Stato da verificare', 1]
  if (r.extra === 'ALLUR_AKSTUR_BANN' || /closed|impass/i.test(en)) return { text: s[1] === 2 ? s[0] : 'Chiusa', level: 2 }
  const more = [r.extra && (EXTRA[r.extra] ?? (s[1] === null ? '' : 'avviso da verificare')), ...r.notes].filter(Boolean)
  return { text: [s[0], ...more].join(', '), level: s[1] === 0 && more.length ? 1 : s[1] }
}

/* `at`: quando li ha letti il telefono. `of`: quando li ha scritti l'ente, che può essere prima. */
export type Roads = { at: number; of: number; by: Record<string, Road> }
export const savedRoads = () => kv.get<Roads>('strade')
/* Tutti i tratti d'Islanda, riletti dopo 10 minuti. Se non si può, un errore: restano quelli salvati. */
export async function loadRoads(): Promise<Roads> {
  const had = await savedRoads()
  if (had && Date.now() - had.at < 6e5) return had
  const r = await fetch('/dati/strade', { signal: AbortSignal.timeout(20000) }), all = await r.json()
  if (!r.ok || !Array.isArray(all) || !all.length) throw new Error('strade')
  const out: Roads = { at: Date.now(), of: Date.parse(all[0].DagsKeyrtUt) || Date.now(), by: Object.fromEntries(all.map((x: any) => [x.IdButur, { name: x.FulltNafnButs || x.StuttNafnButs || '', code: x.AstandYfirbord || null, extra: x.AstandVidbotaruppl || null, en: x.AstandLysingEn || '', notes: [x.FrkvLysingEn, x.AsthungiLysingEn].filter(Boolean) }])) }
  await kv.set('strade', out)
  return out
}
