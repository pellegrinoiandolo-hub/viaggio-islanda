import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTrip } from '../lib/store.jsx'
import { daylight, dayPoint, hm, nightWord } from '../lib/sun.js'
import { fdate } from '../lib/util.js'

const LS = { get: (k) => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } }
const OVAL = 'https://services.swpc.noaa.gov/images/animations/ovation/north/latest.jpg'
const LINKS = [
  ['https://en.vedur.is/weather/forecasts/aurora/', 'Vedur: aurora e nuvole', 'La previsione ufficiale islandese, con la mappa delle nuvole ora per ora'],
  ['https://www.swpc.noaa.gov/products/aurora-30-minute-forecast', 'NOAA: prossimi 30 minuti', 'L\'ovale aurorale in tempo quasi reale'],
  ['https://www.swpc.noaa.gov/products/planetary-k-index', 'NOAA: indice Kp', 'L\'attività geomagnetica dei prossimi 3 giorni'],
]
const next = (ymd, n = 1) => { const t = new Date(ymd + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10) }

/* Kp forecast from NOAA, kept for 3 hours. Accepts both the old layout (first row = keys) and the new one (objects). */
async function kpForecast() {
  const c = LS.get('isl-kp'); if (c && Date.now() - c.t < 3 * 36e5) return c.list
  const r = await fetch('https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json')
  if (!r.ok) throw new Error('kp ' + r.status)
  const j = await r.json()
  const rows = Array.isArray(j[0]) ? j.slice(1).map((x) => Object.fromEntries(j[0].map((k, i) => [k, x[i]]))) : j
  const list = rows.map((x) => [Date.parse(String(x.time_tag).replace(' ', 'T') + (/Z|[+-]\d\d:?\d\d$/.test(x.time_tag) ? '' : 'Z')), +x.kp]).filter(([t, k]) => isFinite(t) && isFinite(k))
  LS.set('isl-kp', { t: Date.now(), list }); return list
}
const cloudKey = (lat, lon) => lat.toFixed(2) + ',' + lon.toFixed(2)
/* Hourly cloud cover for one point, kept for 1 hour. */
async function clouds(lat, lon) {
  const key = cloudKey(lat, lon), c = LS.get('isl-cloud')
  if (c?.key === key && Date.now() - c.t < 36e5) return c.h
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&hourly=cloud_cover,cloud_cover_low,cloud_cover_high&timezone=GMT&forecast_days=4`)
  if (!r.ok) throw new Error('cloud ' + r.status)
  const j = await r.json(), H = j.hourly
  const h = H.time.map((t, i) => [Date.parse(t + 'Z'), H.cloud_cover[i], H.cloud_cover_low[i], H.cloud_cover_high[i]])
  LS.set('isl-cloud', { key, t: Date.now(), h }); return h
}

function verdict(l, kp, cl) {
  if (!l?.dark) return ['no', 'Troppo chiaro: il sole non scende abbastanza']
  if (kp == null || cl == null) return ['', 'Mancano i dati: riprova con la rete']
  if (kp >= 3 && cl < 40) return ['yes', 'Buone probabilità']
  if (kp >= 2 && cl < 75) return ['maybe', 'Possibile: guardate verso nord']
  return ['no', cl >= 75 ? 'Poco probabile: cielo coperto' : 'Poco probabile: attività debole']
}

export default function Aurora() {
  const t = useTrip(), days = t.byCol.days || [], places = t.byCol.places || []
  // Until 6 in the morning (Iceland = UTC) "tonight" is still the night that began yesterday.
  const td = new Date(Date.now() - 6 * 36e5).toISOString().slice(0, 10), i0 = days.findIndex((d) => d.date === td)
  const pt = i0 >= 0 ? dayPoint(places, i0 + 1) : { lat: 64.1466, lon: -21.9426, name: 'Reykjavík' }
  const [kp, setKp] = useState(() => LS.get('isl-kp')?.list || null), [cl, setCl] = useState(() => { const c = LS.get('isl-cloud'); return c?.key === cloudKey(pt.lat, pt.lon) ? c.h : null }), [err, setErr] = useState('')
  const [oval, setOval] = useState(true)
  useEffect(() => {
    let alive = true
    kpForecast().then((x) => alive && setKp(x)).catch(() => alive && setErr('kp'))
    clouds(pt.lat, pt.lon).then((x) => alive && setCl(x)).catch(() => alive && setErr((e) => e || 'cloud'))
    return () => { alive = false }
  }, [pt.lat, pt.lon])

  const nights = [0, 1, 2].map((n) => {
    const day = next(td, n), l = daylight(day, pt.lat, pt.lon)
    const from = l?.dark ? +l.dark[0] : Date.parse(day + 'T22:00:00Z'), to = l?.dark ? +l.dark[1] : Date.parse(next(day) + 'T03:00:00Z')
    const k = kp ? kp.filter(([tt]) => tt + 3 * 36e5 > from && tt < to).map(([, v]) => v) : []
    const hrs = cl ? cl.filter(([tt]) => tt >= from - 18e5 && tt <= to) : []
    const avg = hrs.length ? Math.round(hrs.reduce((a, x) => a + x[1], 0) / hrs.length) : null
    return { day, l, kp: k.length ? Math.max(...k) : null, hrs, avg, v: verdict(l, k.length ? Math.max(...k) : null, avg) }
  })

  const rows = days.map((d, i) => { const p = dayPoint(places, i + 1), l = daylight(d.date, p.lat, p.lon); return { d, i, p, l, w: nightWord(l) } })
  const same = rows.length > 0 && rows.every((r) => r.w === rows[0].w) // one sentence instead of a column that repeats it

  return <section className="page">
    <header className="page-head"><div><h1>Aurora boreale</h1>
      <p className="lede">Per vederla servono tre cose insieme: cielo buio, cielo sgombro e un po' di attività solare. Ad agosto la prima è il limite: le notti tornano buie solo per poche ore, e sempre di più verso fine mese.</p></div></header>

    <div className="panel night"><h2 className="panel-title">Le prossime notti a {pt.name}</h2>
      {i0 < 0 && <p className="note">Prima del viaggio mostra Reykjavík, così potete provarla adesso. Durante il viaggio usa il posto di ogni giorno.</p>}
      <div className="aur">{nights.map((n) => <div key={n.day} className={'aur-night ' + n.v[0]}>
        <p className="kicker">{n.day === td ? 'Stanotte' : fdate(n.day, { weekday: 'long', day: 'numeric', month: 'short' })}</p>
        <p className="aur-v">{n.v[1]}</p>
        <p className="note">{n.l?.dark ? 'Buio dalle ' + hm(n.l.dark[0]) + ' alle ' + hm(n.l.dark[1]) : nightWord(n.l)}</p>
        <p className="note">Attività (Kp): <b>{n.kp != null ? n.kp.toFixed(1).replace('.', ',') : '—'}</b> · Nuvole: <b>{n.avg != null ? n.avg + '%' : '—'}</b></p>
        {n.hrs.length > 0 && <div className="aur-hrs" aria-label="Nuvole ora per ora">{n.hrs.map(([tt, c]) => <span key={tt} title={hm(new Date(tt)) + ': ' + c + '% di nuvole'}><i style={{ opacity: 0.15 + c / 120 }} /><small>{hm(new Date(tt)).slice(0, 2)}</small></span>)}</div>}
      </div>)}</div>
      {err && <p className="note">Alcuni dati non sono arrivati: senza rete restano quelli dell'ultima volta.</p>}
      <p className="note">Kp da 2-3 basta in Islanda, sopra 5 è una tempesta. Le nuvole sono la media nelle ore di buio (Open-Meteo); le nuvole alte e sottili spesso lasciano passare l'aurora. Orari in ora islandese.</p>
    </div>

    <div className="aur-grid">
      <div className="panel"><h2 className="panel-title">Ovale aurorale adesso</h2>
        {oval ? <img className="aur-oval" src={OVAL} alt="Mappa NOAA dell'ovale aurorale sull'emisfero nord: le zone verdi e rosse sono dove l'aurora è più probabile in questo momento" loading="lazy" onError={() => setOval(false)} />
          : <p className="note">L'immagine NOAA non si carica senza rete.</p>}
        <p className="note">Previsione NOAA a 30 minuti. Se l'Islanda è dentro la fascia verde e il cielo è sgombro, uscite.</p></div>
      <div className="panel"><h2 className="panel-title">Radar e previsioni</h2>
        <div className="quick">{LINKS.map(([h, n, s]) => <a key={h} href={h} target="_blank" rel="noopener noreferrer"><b>{n}</b><span>{s}</span></a>)}</div>
        <h3 className="aur-h">Consigli</h3>
        <ul><li>Allontanatevi dalle luci del paese e guardate verso nord</li><li>Il momento migliore è intorno a mezzanotte, ora islandese</li><li>Al telefono: modalità notte, appoggiato fermo, esposizione di qualche secondo</li><li>All'inizio sembra una nuvola grigio-verde: la fotocamera la vede prima degli occhi</li></ul></div>
    </div>

    <div className="panel"><h2 className="panel-title">Luce e buio nei giorni del viaggio</h2>
      {same && <p>Tutte le notti: {rows[0].w.charAt(0).toLowerCase() + rows[0].w.slice(1)}.</p>}
      <div className="table-wrap"><table className="aur-t"><thead><tr><th>Giorno</th><th>Alba</th><th>Tramonto</th><th>Buio per l'aurora</th>{!same && <th>Notte</th>}</tr></thead>
        <tbody>{rows.map(({ d, i, p, l, w }) => <tr key={d.id}><td><Link to={'/itinerario#' + d.id}>{d.date ? fdate(d.date) : 'Giorno ' + (i + 1)}</Link><small>{p.name}</small></td>
            <td data-l="Alba">{hm(l?.rise)}</td><td data-l="Tramonto">{hm(l?.set)}</td><td data-l="Buio">{l?.dark ? hm(l.dark[0]) + '–' + hm(l.dark[1]) : '—'}</td>{!same && <td className="aur-w">{w}</td>}</tr>)}</tbody></table></div>
      <p className="note">Calcolati sul telefono per i luoghi di ogni giorno. "Buio" vuol dire sole almeno 6 gradi sotto l'orizzonte: l'aurora si vede se è abbastanza forte; con il sole oltre 12 gradi sotto la notte è davvero scura.</p>
    </div>
  </section>
}
