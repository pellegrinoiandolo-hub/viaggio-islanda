/* Road conditions from the Icelandic road administration (Vegagerðin, CC BY 4.0). Its server does not let other sites read it: /dati/strade is forwarded by Vercel (vercel.json). */
const LS = { get: (k) => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } }

// [id of the stretch, road number, name], in driving order
export const ROADS = [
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

// level: 0 free, 1 take care, 2 closed, null unknown
const STATE = {
  GREIDFAERT: ['Libera', 0], HALKUBLETTIR: ['Ghiaccio a tratti', 1], HALKA: ['Ghiaccio', 1], SNJOTHEKJA: ['Neve sulla strada', 1], THAEFINGUR: ['Neve, guida difficile', 1],
  OFAERT_ANNAD: ['Impraticabile', 2], OFAERT_VEDUR: ['Impraticabile per maltempo', 2], LOKAD: ['Chiusa', 2], OTHEKKT: ['Nessuna informazione', null], EKKI_I_THJONUSTU: ['Nessuna informazione', null],
}
const EXTRA = { ELJAGANGUR: 'rovesci di neve', SKAFRENNINGUR: 'neve spostata dal vento', SNJOKOMA: 'nevica', MOKSTUR: 'spazzaneve al lavoro', OVEDUR: 'tempesta', STORHRID: 'bufera' }

/* State in Italian. A code not in the list shows the official English words and is never called free. */
export function roadState(r) {
  const en = r?.en || ''
  if (!r || (!r.code && !en)) return { text: 'Nessuna informazione', level: null }
  if (r.extra === 'ALLUR_AKSTUR_BANN' || /closed|impass/i.test(en)) return { text: STATE[r.code]?.[1] === 2 ? STATE[r.code][0] : 'Chiusa', level: 2 }
  const s = STATE[r.code] || [en || 'Stato da verificare', 1]
  const more = [EXTRA[r.extra], ...(r.notes || [])].filter(Boolean)
  return { text: [s[0], ...more].join(', '), level: s[1] === 0 && more.length ? 1 : s[1] }
}

export const savedRoads = () => LS.get('isl-strade')
/* Every stretch in Iceland, asked again after 10 minutes and kept for when there is no network. */
export async function loadRoads() {
  const c = savedRoads()
  if (c && Date.now() - c.at < 6e5) return c
  const r = await fetch('/dati/strade')
  if (!r.ok) throw new Error('strade ' + r.status)
  const j = await r.json()
  if (!Array.isArray(j) || !j.length) throw new Error('strade: risposta vuota')
  const by = Object.fromEntries(j.map((x) => [x.IdButur, { name: x.FulltNafnButs || x.StuttNafnButs || '', code: x.AstandYfirbord, extra: x.AstandVidbotaruppl, en: x.AstandLysingEn, notes: [x.FrkvLysingEn, x.AsthungiLysingEn].filter(Boolean) }]))
  const out = { at: Date.now(), of: Date.parse(j[0].DagsKeyrtUt) || Date.now(), by } // of: when the source wrote the data, which may be older than the download
  LS.set('isl-strade', out); return out
}
