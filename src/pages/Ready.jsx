import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ask, forecast, savedForecast } from '../components/Weather.jsx'
import { cloudKey, loadClouds, nightsAhead, savedClouds } from '../lib/clouds.js'
import { loadRoads, savedRoads } from '../lib/roads.js'
import { photoUrl, useTrip } from '../lib/store.jsx'
import { dayNum } from '../lib/util.js'

const fresh = (at) => Date.now() - at < 864e5
const when = (at) => new Date(at).toLocaleString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
const urls = async (test) => { // what the service worker has kept, read from the caches themselves
  if (!('caches' in window)) return []
  const names = (await caches.keys()).filter(test)
  return (await Promise.all(names.map(async (n) => (await (await caches.open(n)).keys()).map((r) => r.url)))).flat()
}
const ZOOMS = [9, 10, 11, 12, 13, 14, 15, 16, 17] // from here the roads around a place can be read
const tile = (p, z) => {
  const r = +p.lat * Math.PI / 180, n = 2 ** z
  return `https://tile.openstreetmap.org/${z}/${Math.floor((+p.lon + 180) / 360 * n)}/${Math.floor((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * n)}.png`
}
const placed = (p) => p.lat != null && p.lat !== '' && p.lon != null && p.lon !== '' && isFinite(+p.lat) && isFinite(+p.lon)
const forecasts = (days, places) => days.map((d, i) => ({ d, q: ask(days, places, i) })).filter(({ d, q }) => q.sp.length && q.when === d.date).map((x) => x.q)

/* One row per thing needed without network: { name, ok, state, text }. ok null = cannot be had yet, does not count as missing. */
async function inspect({ days, places, photos, pending, syncedAt }) {
  const [app, kept, tiles] = await Promise.all([urls((n) => n.startsWith('app-')), urls((n) => n === 'run-v1'), urls((n) => n === 'tiles-v1')])
  const K = new Set(kept), T = new Set(tiles)
  const pics = photos.filter((p) => K.has(photoUrl(p.path))).length
  const byDay = days.map((_, i) => ({ n: i + 1, ps: places.filter((p) => dayNum(p.day) === i + 1 && placed(p)) })).filter((x) => x.ps.length)
  const blank = byDay.filter((x) => !x.ps.every((p) => ZOOMS.some((z) => T.has(tile(p, z))))).map((x) => x.n)
  const fc = forecasts(days, places), met = fc.filter((q) => fresh(savedForecast(q.key)?.at)).length
  const nights = nightsAhead(days, places), cl = savedClouds(), cloudy = fresh(cl?.t) ? nights.filter((n) => cl.by[cloudKey(n.p)]).length : 0
  const roads = savedRoads()
  return [
    { name: 'App e foto dei luoghi', ok: app.length > 0, text: app.length ? 'Le pagine e le foto dei luoghi sono sul telefono.' : 'Lasciate aperta questa pagina qualche minuto con il wifi.' },
    { name: 'Piano del viaggio', ok: !pending && fresh(syncedAt), text: pending ? (pending === 1 ? '1 modifica ancora da inviare.' : pending + ' modifiche ancora da inviare.') : syncedAt ? 'Aggiornato ' + when(syncedAt) + '.' : 'Mai scaricato.' },
    { name: 'Foto del gruppo', ok: pics === photos.length, text: photos.length ? `${pics} su ${photos.length} sul telefono.` : 'Nessuna foto caricata per ora.' },
    { name: 'Meteo', ok: fc.length ? met === fc.length : null, state: fc.length ? '' : 'Non ancora', text: fc.length ? `Previsioni recenti per ${met} giorni su ${fc.length}.` : 'Le previsioni arrivano circa due settimane prima.' },
    { name: 'Nuvole per l\'aurora', ok: nights.length ? cloudy === nights.length : null, state: nights.length ? '' : 'Non ancora', text: nights.length ? `Previsioni recenti per ${cloudy} notti su ${nights.length}.` : 'Le previsioni arrivano circa due settimane prima.' },
    { name: 'Strade', ok: !!roads && fresh(roads.of), text: roads ? 'Stato di ' + when(roads.of) + '.' : 'Mai scaricate.' },
    { name: 'Mappa', ok: !blank.length, map: blank[0], text: blank.length ? 'Da aprire con il wifi, ingrandendo intorno alle tappe: ' + (blank.length === 1 ? 'giorno ' : 'giorni ') + blank.join(', ') + '.' : 'Le zone di tutte le tappe sono sul telefono.' },
  ]
}

export default function Ready() {
  const t = useTrip(), { photos, pending, syncedAt, offline } = t, days = t.byCol.days, all = t.byCol.places
  const [rows, setRows] = useState(null), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false)
  const look = useCallback(async () => {
    const places = (all || []).filter((p) => !p.gem) // the same places as the weather and the route on the home page
    setRows(await inspect({ days: days || [], places, photos, pending, syncedAt }))
  }, [days, all, photos, pending, syncedAt])
  useEffect(() => { look(); if (import.meta.env.PROD) navigator.serviceWorker?.ready.then(look) }, [look])

  async function download() {
    setBusy(true); setFailed(false)
    navigator.storage?.persist?.().catch(() => {}) // asks the browser not to throw the saved data away
    const have = new Set(await urls((n) => n === 'run-v1')), left = photos.map((p) => photoUrl(p.path)).filter((u) => !have.has(u))
    const pictures = async () => { while (left.length) await Promise.all(left.splice(0, 6).map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error('foto ' + r.status) }))) } // the service worker keeps them
    const weather = async () => { for (const q of forecasts(days || [], (all || []).filter((p) => !p.gem))) await forecast(q) }
    const done = await Promise.allSettled([t.reload(), pictures(), weather(), loadClouds(nightsAhead(days || [], all || []).map((n) => n.p)), loadRoads()])
    setFailed(done.some((x) => x.status === 'rejected')); await look(); setBusy(false)
  }

  const missing = rows?.filter((r) => r.ok === false) || []
  return <section className="page narrow">
    <header className="page-head"><div><h1>Pronti a partire</h1>
      <p className="lede">Cosa funziona su questo telefono quando non c'è rete. Fate il controllo ognuno sul proprio, la sera prima di ogni tappa.</p></div></header>
    <div className="panel">
      <h2 className="panel-title" aria-live="polite">{!rows ? 'Controllo il telefono…' : !missing.length ? 'Tutto pronto anche senza rete' : missing.length === 1 ? 'Manca una cosa' : `Mancano ${missing.length} cose`}</h2>
      {rows && <ul className="plain">{rows.map((r) => <li key={r.name} className="road"><span><b>{r.name}</b><br /><span className="note">{r.text}</span>{r.map && <><br /><Link to={'/mappa?g=' + r.map}>Apri la mappa del giorno {r.map}</Link></>}</span>
        <span className={'road-s ' + (r.ok ? 'ok' : r.ok === false ? 'care' : '')}>{r.ok ? 'Pronto' : r.state || 'Manca'}</span></li>)}</ul>}
      {rows && missing.some((r) => r.name !== 'Mappa') && <p><button className="btn" disabled={busy || offline} onClick={download}>{busy ? 'Scarico…' : 'Scarica quello che manca'}</button></p>}
      {offline && <p className="note">Per scaricare serve la rete.</p>}
      {failed && <p className="note" role="alert">Qualcosa non si è scaricato: riprovate fra poco.</p>}
      <p className="note">La mappa si salva solo guardandola: OpenStreetMap non permette di scaricarla tutta insieme. Dove manca resta la sagoma dell'Islanda.</p>
    </div>
    <p className="note">Se avete messo l'icona nella schermata Home, aprite il sito da lì: su iPhone l'app e Safari tengono i dati separati. Per la prova finale: modalità aereo, e riaprite il sito.</p>
  </section>
}
