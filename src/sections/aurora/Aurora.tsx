import { Fragment, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore, useTrip } from '../../core/store'
import { PACKS } from '../../core/packs'
import { clock, daylight, nextDay, nightWord, type Light } from '../../core/sun'
import { fdate, isDate, longTime, upper } from '../../core/util'
import { Icon } from '../../ui/Icon'
import { useWide } from '../../ui/useWide'
import { cloudKey, loadClouds, loadKp, night, savedClouds, savedKp, spotOf, spotOn, tonight, type Clouds, type Kp, type Spot } from './sky'
import './aurora.css'

const OVAL = 'https://services.swpc.noaa.gov/images/animations/ovation/north/latest.jpg'
const LINKS = [['https://www.swpc.noaa.gov/products/aurora-30-minute-forecast', 'NOAA: prossimi 30 minuti', 'L\'ovale aurorale quasi in diretta'], ['https://www.swpc.noaa.gov/products/planetary-k-index', 'NOAA: indice Kp', 'L\'attività dei prossimi 3 giorni']] as const
const rises = (l: Light | null) => (!l ? '' : l.hours === 24 ? 'Il sole non tramonta' : l.hours === 0 ? 'Il sole non sorge' : '')

export default function Aurora() {
  const t = useTrip(), days = t.col('days'), places = t.col('places'), { offline } = useStore(), at = spotOn(t), wide = useWide()
  const [kp, setKp] = useState<Kp>(), [cl, setCl] = useState<Record<string, Clouds>>({}), [bad, setBad] = useState(false), [oval, setOval] = useState(true)
  const first = spotOf(places, -1), far = (a: Spot, b: Spot) => Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1])
  const known: Spot[] = [] // i posti di cui si sa il fuso: gli altri prendono quello del più vicino
  const zone = (s: Spot | null) => (s && (cl[cloudKey(s)]?.zone || cl[cloudKey([...known].sort((a, b) => far(a, s) - far(b, s))[0] ?? s)]?.zone)) || '', now = tonight(at, zone(first))
  const soon = [0, 1, 2].map((n) => nextDay(now, n)).flatMap((day) => { const s = at(day); return s ? [{ day, s }] : [] })
  const trip = days.flatMap((d, i) => { const s = spotOf(places, i); return s && isDate(d.date) ? [{ d, i, s, day: d.date }] : [] })
  const spots = [...new Map([...soon, ...trip.filter((x) => x.day >= now && x.day <= nextDay(now, 14))].map(({ s }) => [cloudKey(s), s])).values()], keys = spots.map(cloudKey).join(' ')
  known.push(...spots.filter((s) => cl[cloudKey(s)]?.zone))
  useEffect(() => {
    let on = true
    const put = (s: Spot, over: boolean) => (c?: Clouds) => { if (on && c) setCl((all) => (over || !all[cloudKey(s)] ? { ...all, [cloudKey(s)]: c } : all)) }, fail = () => { if (on) setBad(true) }
    setBad(false); savedKp().then((x) => { if (on && x) setKp((had) => had ?? x) }); loadKp().then((x) => { if (on) setKp(x) }, fail)
    for (const s of spots) { savedClouds(s).then(put(s, false)); loadClouds(s).then(put(s, true), fail) }
    return () => { on = false }
  }, [keys, offline]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!first) return <div className="body"><h1>Aurora</h1><p>Serve almeno un luogo con una posizione: buio e nuvole si calcolano lì. Aggiungila nella scheda di un <Link to="../luoghi">luogo</Link>.</p></div>

  const nights = soon.map(({ day, s }) => night(day, s, kp, cl[cloudKey(s)])), oldest = Math.min(...spots.map((s) => cl[cloudKey(s)]?.at ?? Infinity))
  const rows = trip.map((x) => ({ ...x, l: daylight(x.day, ...x.s.at), c: x.day >= now ? night(x.day, x.s, kp, cl[cloudKey(x.s)]).clouds : null })), words = rows.map((r) => nightWord(r.l))
  const same = new Set(words).size === 1, cloudy = rows.some((r) => r.c != null)
  return <div className="body"><h1>Aurora</h1>
    <p>Per vederla servono tre cose insieme: buio, cielo sgombro e un po' di attività solare.</p>
    <section><h2>Le prossime notti</h2>
      {!days.some((d) => d.date === now) && <p className="mu">Fuori dalle date del viaggio vale per {first.name}. In viaggio ogni notte ha il suo posto.</p>}
      <ul className="nights" aria-label="Le prossime notti">{nights.map((n) => <li key={n.day} data-say={n.say[0]}>
        <p>{n.day === now ? 'Stanotte' : upper(fdate(n.day))}, {n.s.name}</p><h3>{n.say[1]}</h3>
        <p>{n.light?.dark ? (n.light.low < -6 && n.light.hours === 0 && +n.light.dark[1] - +n.light.dark[0] > 23 * 36e5 ? 'Buio tutto il giorno' : `Buio dalle ${clock(n.light.dark[0], n.zone)} alle ${clock(n.light.dark[1], n.zone)}`) : nightWord(n.light)}</p>
        <p>Attività (Kp) <b>{n.kp != null ? n.kp.toFixed(1).replace('.', ',') : '—'}</b>, nuvole <b>{n.clouds != null ? n.clouds + '%' : '—'}</b></p>
        {n.hours.length > 0 && <><p className="cap" aria-hidden="true">Nuvole ora per ora</p><ol className="hours" aria-label="Nuvole ora per ora">{n.hours.map(([h, c]) => <li key={h}><i style={{ height: Math.max(3, c * .56) }} /><span className="sr">{clock(h, n.zone)}: {c}%</span><small aria-hidden="true">{clock(h, n.zone).slice(0, 2)}</small></li>)}</ol></>}
      </li>)}</ul>
      {bad && <p className="warn">Alcuni dati non sono arrivati: restano quelli dell'ultima volta.{isFinite(oldest) && ` Nuvole scaricate ${longTime(oldest)}.`}</p>}
      <p className="mu">In Islanda e nel nord della Norvegia basta Kp 2 o 3, più a sud ne serve di più; sopra 5 è una tempesta. Le nuvole sono la media nelle ore di buio (Open-Meteo): quelle alte e sottili spesso lasciano passare l'aurora. {nights.every((n) => n.zone) ? 'Orari del posto.' : 'Orari del telefono: quelli del posto arrivano con la rete.'}</p></section>
    {rows.length > 0 && <section><h2>Luce e buio nei giorni del viaggio</h2>
      {same && <p>Vale per tutte le notti. {words[0]}.</p>}
      <div className="wide-table" role="region" aria-label="Luce e buio" tabIndex={0}><table><thead><tr>{wide && <th scope="col">Giorno</th>}<th scope="col">Alba</th><th scope="col">Tramonto</th><th scope="col">Buio</th>{cloudy && <th scope="col">Nuvole</th>}{!same && <th scope="col">Notte</th>}</tr></thead>
        <tbody>{rows.map(({ d, i, s, day, l, c }, n) => { const name = <><Link to={'../viaggio?g=' + (i + 1)}>{upper(fdate(day, { weekday: 'short', day: 'numeric', month: 'short' }))}</Link> {s.name}</>
          return <Fragment key={d.id}>{!wide && <tr><th scope="rowgroup" colSpan={9}>{name}</th></tr>}<tr>{wide && <th scope="row">{name}</th>}
          {rises(l) ? <td colSpan={2}>{rises(l)}</td> : <><td>{clock(l!.rise!, zone(s))}</td><td>{clock(l!.set!, zone(s))}</td></>}
          <td>{l?.dark ? `${clock(l.dark[0], zone(s))}–${clock(l.dark[1], zone(s))}` : '—'}</td>{cloudy && <td>{c != null ? c + '%' : '—'}</td>}{!same && <td>{words[n]}</td>}</tr></Fragment> })}</tbody></table></div>
      <p className="mu">Calcolati sul telefono. «Buio» vuol dire sole almeno 6 gradi sotto l'orizzonte; oltre 12 gradi la notte è davvero scura.{cloudy && ' Oltre i 3-4 giorni le nuvole sono solo un\'indicazione.'}</p></section>}
    <div className="two-up"><section><h2>L'ovale aurorale adesso</h2>
      {oval ? <img className="oval" src={OVAL} alt="Mappa NOAA dell'emisfero nord: dove è verde o rossa l'aurora è più probabile adesso" loading="lazy" onError={() => setOval(false)} /> : <p>L'immagine non si carica senza rete.</p>}
      <p className="mu">Previsione NOAA a 30 minuti. Se siete dentro la fascia verde e il cielo è sgombro, uscite.</p></section>
      <section><h2>Consigli</h2><ul className="dots"><li>Allontanatevi dalle luci del paese e guardate verso nord</li><li>Il momento migliore è intorno a mezzanotte</li><li>Telefono in modalità notte, appoggiato fermo, qualche secondo di esposizione</li><li>All'inizio sembra una nuvola grigio-verde: la fotocamera la vede prima degli occhi</li></ul></section></div>
    <ul className="links">{[...(PACKS[t.trip.pack ?? '']?.sky ?? []), ...LINKS].map(([url, name, what]) => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer"><Icon name="external-link" size={20} /><b>{name}</b><span>{what}</span></a></li>)}</ul>
  </div>
}
