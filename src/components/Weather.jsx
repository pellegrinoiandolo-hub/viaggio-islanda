import { useEffect, useState } from 'react'
import { dayNum, fdate, today, ymd } from '../lib/util.js'

const SKY = { 0: 'Sereno', 1: 'Poco nuvoloso', 2: 'Nuvoloso a tratti', 3: 'Coperto', 45: 'Nebbia', 48: 'Nebbia gelata', 51: 'Pioviggine', 53: 'Pioviggine', 55: 'Pioviggine fitta',
  56: 'Pioviggine gelata', 57: 'Pioviggine gelata', 61: 'Pioggia debole', 63: 'Pioggia', 65: 'Pioggia forte', 66: 'Pioggia gelata', 67: 'Pioggia gelata', 71: 'Neve debole',
  73: 'Neve', 75: 'Neve forte', 77: 'Nevischio', 80: 'Rovesci', 81: 'Rovesci', 82: 'Rovesci forti', 85: 'Rovesci di neve', 86: 'Rovesci di neve', 95: 'Temporale', 96: 'Temporale e grandine', 99: 'Temporale e grandine' }
const DAILY = 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max'
const RANGE = 15 // Open-Meteo forecasts up to 16 days ahead

const km = (a, b) => Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 111 * Math.cos(a.lat * Math.PI / 180))
const LS = { get: (k) => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } }

/* Up to four places of the day, skipping those a few km from one already chosen. */
export function spots(places, n) {
  const out = []
  for (const p of places.filter((x) => dayNum(x.day) === n && isFinite(+x.lat) && isFinite(+x.lon) && x.lat !== '' && x.lat != null)) {
    const q = { name: p.name, lat: +p.lat, lon: +p.lon }
    if (!out.some((o) => km(o, q) < 8)) out.push(q)
  }
  return out.slice(0, 4)
}

export const savedForecast = (key) => LS.get('isl-meteo')?.[key]
/* Forecast of one date for a few places, asked again after an hour. Every date from today on stays on the phone, for when there is no network. */
export async function forecast({ key, when, sp }) {
  const c = savedForecast(key)
  if (c && Date.now() - c.at < 3600e3) return c
  const u = 'https://api.open-meteo.com/v1/forecast?latitude=' + sp.map((s) => s.lat).join(',') + '&longitude=' + sp.map((s) => s.lon).join(',') +
    '&daily=' + DAILY + '&wind_speed_unit=ms&timezone=GMT&start_date=' + when + '&end_date=' + when
  const r = await fetch(u)
  if (!r.ok) throw new Error('meteo ' + r.status)
  const j = await r.json()
  const rows = (Array.isArray(j) ? j : [j]).map((x, i) => { const v = x.daily; return { name: sp[i].name, code: v.weather_code[0], hi: v.temperature_2m_max[0], lo: v.temperature_2m_min[0],
    rain: v.precipitation_sum[0], prob: v.precipitation_probability_max?.[0], wind: v.wind_speed_10m_max[0], gust: v.wind_gusts_10m_max[0] } })
  const out = { at: Date.now(), rows }, keep = Object.entries(LS.get('isl-meteo') || {}).filter(([k, v]) => v?.rows && k.slice(0, 10) >= today())
  LS.set('isl-meteo', { ...Object.fromEntries(keep), [key]: out })
  return out
}

/* What to ask for day i: its own date when the forecast reaches it, otherwise today. */
export function ask(days, places, i) {
  const td = today(), last = new Date(td + 'T12:00'); last.setDate(last.getDate() + RANGE)
  const d = days[i], sp = d ? spots(places, i + 1) : [], when = d?.date && d.date >= td && d.date <= ymd(last) ? d.date : td
  return { d, sp, when, key: when + '|' + sp.map((s) => s.lat + ',' + s.lon).join(';') }
}

export default function Weather({ days, places, start }) {
  const [sel, setSel] = useState(start)
  const q = ask(days, places, sel), { d, sp, when, key } = q, next = ask(days, places, start + 1)
  const [res, setRes] = useState(() => savedForecast(key) || null)
  const [err, setErr] = useState(false)

  useEffect(() => { setSel(start) }, [start])
  useEffect(() => {
    if (!sp.length) return
    let alive = true; setErr(false); setRes(savedForecast(key) || null)
    forecast(q).then((x) => alive && setRes(x)).catch(() => alive && setErr(true))
    return () => { alive = false }
  }, [key]) // eslint-disable-line
  useEffect(() => { // the next day too: tomorrow morning there may be no network
    if (next.sp.length && next.when === next.d.date) forecast(next).catch(() => {})
  }, [next.key]) // eslint-disable-line

  if (!days.length) return null
  const gusty = res?.rows.some((r) => r.gust >= 20)
  return <div className="panel meteo">
    <div className="meteo-head"><h2 className="panel-title">Meteo</h2>
      <select value={sel} onChange={(e) => setSel(+e.target.value)} aria-label="Giorno del meteo">{days.map((x, i) => <option key={x.id} value={i}>Giorno {i + 1}{x.title ? ': ' + x.title : ''}</option>)}</select></div>
    <p className="note">{when === d?.date ? 'Previsioni per ' + fdate(when, { weekday: 'long', day: 'numeric', month: 'long' }) + '.'
      : `Il tempo di oggi nei posti del giorno ${sel + 1}. Le previsioni per quella data arrivano circa due settimane prima.`}</p>
    {!sp.length ? <p className="note">Nessun luogo con coordinate per questo giorno: aggiungile nella scheda del luogo.</p>
      : !res ? <p className="note">{err ? 'Meteo non disponibile senza rete.' : 'Carico il meteo…'}</p>
      : <>
        {gusty && <p className="meteo-warn">Raffiche oltre 20 m/s: tenete forte le portiere dell'auto ed evitate i sentieri esposti.</p>}
        <div className="meteo-list">{res.rows.map((r) => <div key={r.name} className="meteo-row">
          <div><b>{r.name}</b><span className="note">{SKY[r.code] ?? 'Variabile'}</span></div>
          <div className="meteo-t"><b>{Math.round(r.hi)}°</b><span>{Math.round(r.lo)}°</span></div>
          <div className="meteo-x"><span>{r.rain >= 0.1 ? 'Pioggia ' + r.rain.toFixed(1).replace('.', ',') + ' mm' + (r.prob != null ? ` (${r.prob}%)` : '') : r.prob >= 20 ? `Pioggia possibile (${r.prob}%)` : 'Niente pioggia'}</span>
            <span className={r.gust >= 20 ? 'neg' : ''}>Vento {Math.round(r.wind)} m/s, raffiche {Math.round(r.gust)}</span></div>
        </div>)}</div>
        <p className="note">{err ? 'Senza rete: dati di ' + new Date(res.at).toLocaleString('it-IT', { weekday: 'long', hour: '2-digit', minute: '2-digit' }) + '. ' : ''}Fonte Open-Meteo. Per le allerte ufficiali: <a href="https://en.vedur.is" target="_blank" rel="noopener noreferrer">vedur.is</a></p>
      </>}
  </div>
}
