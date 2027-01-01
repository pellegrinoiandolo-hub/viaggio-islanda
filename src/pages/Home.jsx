import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTrip, photoUrl } from '../lib/store.jsx'
import TripMap from '../components/Map.jsx'
import Weather from '../components/Weather.jsx'
import { DayBody, dayCover, photosFor } from '../components/Card.jsx'
import { Cover, Lightbox } from '../components/ui.jsx'
import { dayNum, daysTo, eur, fdate, today } from '../lib/util.js'

const LINKS = [
  ['https://safetravel.is', 'SafeTravel', 'Allerte e piano di viaggio'],
  ['https://en.vedur.is', 'Vedur', 'Meteo ufficiale'],
  ['https://www.re.is/highland-bus/', 'Highland Bus', 'Bus per gli altipiani'],
]

const SOS = <a className="sos" href="tel:112"><b>112</b><span>Numero unico per ogni emergenza: ambulanza, polizia, soccorso alpino.</span></a>

export default function Home() {
  const t = useTrip(), days = t.byCol.days || [], places = t.byCol.places || []
  const td = today(), i0 = days.findIndex((d) => d.date === td)
  const inTrip = i0 >= 0, before = !t.info.start || td < t.info.start
  const i = inTrip ? i0 : 0, d = days[i]
  const left = daysTo(t.info.start)
  const [lb, setLb] = useState(null)
  const gems = places.filter((p) => p.gem && dayNum(p.day) === i + 1)
  const T = t.byCol.tasks || [], done = T.filter((x) => x.done).length
  const st = (t.byCol.stays || []).filter((s) => s.status === 'Prenotato'), bn = st.reduce((a, s) => a + (+s.nights || 0), 0)
  const nights = t.info.start && t.info.end ? Math.round((new Date(t.info.end + 'T12:00') - new Date(t.info.start + 'T12:00')) / 864e5) : 0
  const shown = t.photos.filter((p) => p.col !== 'costs') // receipts stay with their costs
  const P = t.byCol.pack || [], pd = P.filter((x) => x.done).length
  const [cv, setCv] = useState({ k: 'isk', v: '1000' }) // the field being typed in keeps its text; the other is computed
  const iskv = cv.k === 'isk' ? cv.v : cv.v === '' ? '' : String(Math.round(cv.v * t.rate))
  const eurv = cv.k === 'eur' ? cv.v : cv.v === '' ? '' : (cv.v / t.rate).toFixed(2)

  return <section className="page home">
    {d && <div className={'hero' + (inTrip ? ' now' : '')}>
      <Cover big photos={photosFor('days', d, i, t.photos, places)} {...dayCover(d, i, places)} seed={d.id} title={d.title} onOpen={() => setLb(0)}>
        <div className="hero-text">
          <p className="hero-kicker">{inTrip ? `Oggi, giorno ${i + 1}, ${fdate(d.date, { weekday: 'long', day: 'numeric', month: 'long' })}` : before ? (left > 1 ? `Mancano ${left} giorni. Si comincia così` : left === 1 ? 'Manca un giorno. Si comincia così' : 'Si comincia così') : 'Il viaggio'}</p>
          <h1 className="hero-title">{inTrip ? d.title : (t.info.name || 'Islanda 2027')}</h1>
          {!inTrip && <p className="hero-sub">{t.info.start && t.info.end ? fdate(t.info.start, { day: 'numeric', month: 'long' }) + ' – ' + fdate(t.info.end, { day: 'numeric', month: 'long', year: 'numeric' }) + ', ' : ''}{t.members.length || '?'} persone</p>}
        </div>
      </Cover>
    </div>}
    {lb != null && d && <Lightbox list={photosFor('days', d, i, t.photos, places)} index={0} onClose={() => setLb(null)} />}

    <div className="home-grid">
      <div className="home-main">
        {d && <div className="panel today"><DayBody d={d} i={i} as="h2" bare={inTrip} />
          {inTrip && days[i + 1] && <p className="note">Domani: {days[i + 1].title}{days[i + 1].base ? ', notte a ' + days[i + 1].base : ''}</p>}
          <p className="links"><Link to="/itinerario">Tutto l'itinerario</Link>{(inTrip || (before && left != null && left <= 14)) && <Link to="/pronti">Pronti senza rete?</Link>}{inTrip && <Link to="/strade">Stato delle strade</Link>}{inTrip && <Link to={'/diario#g-' + d.id}>Diario di oggi</Link>}</p></div>}
        {inTrip && SOS}
        {gems.length > 0 && <div className="panel"><h2 className="panel-title"><i className="key gem" /> {inTrip ? 'Chicche di oggi' : 'Chicche del primo giorno'}</h2>
          <ul className="plain">{gems.map((p) => <li key={p.id}><Link to={'/luoghi#' + p.id}>{p.name}</Link>{p.time && <span className="note"> {p.time}</span>}</li>)}</ul>
          <p className="links"><Link to={'/mappa?g=' + (i + 1)}>Sulla mappa</Link><Link to="/luoghi">Tutti i luoghi</Link></p></div>}
        <Weather days={days} places={places.filter((p) => !p.gem)} start={i} />
        {before && <div className="figures">
          <div className="figure"><b>{done} di {T.length}</b><span>{T.length && done === T.length ? 'tutto prenotato' : 'prenotazioni fatte'}</span><div className="bar"><i style={{ scale: (T.length ? done / T.length * 100 : 0) + '% 1' }} /></div></div>
          <div className="figure"><b>{bn} di {nights || '?'}</b><span>notti prenotate</span><div className="bar"><i style={{ scale: (nights ? Math.min(100, bn / nights * 100) : 0) + '% 1' }} /></div></div>
          <div className="figure"><b>{pd} di {P.length}</b><span>{P.length && pd === P.length ? 'valigia pronta' : 'cose in valigia'}</span><div className="bar"><i style={{ scale: (P.length ? pd / P.length * 100 : 0) + '% 1' }} /></div></div>
        </div>}
        <div className="panel map-panel"><h2 className="panel-title">Il percorso</h2><TripMap places={places} highlightDay={inTrip ? i + 1 : null} /><p className="note">Il numero è il giorno, i rombi gialli sono le chicche. Tocca un punto per aprire la scheda. <Link to="/mappa">Mappa completa</Link></p></div>
      </div>
      <aside className="home-side">
        {!inTrip && SOS}
        <div className="panel"><h2 className="panel-title">Link rapidi</h2><div className="quick"><Link to="/strade"><b>Strade</b><span>Aperte e chiuse, adesso</span></Link>{LINKS.map(([h, n, s]) => <a key={h} href={h} target="_blank" rel="noopener noreferrer"><b>{n}</b><span>{s}</span></a>)}</div></div>
        <div className="panel"><h2 className="panel-title">Corone ed euro</h2>
          <div className="conv"><label className="fld"><span>Corone</span><input type="number" inputMode="decimal" value={iskv} onChange={(e) => setCv({ k: 'isk', v: e.target.value })} /></label>
            <label className="fld"><span>Euro</span><input type="number" inputMode="decimal" value={eurv} onChange={(e) => setCv({ k: 'eur', v: e.target.value })} /></label></div>
          <p className="note">1 € = {t.rate} ISK. Il cambio si aggiorna in <Link to="/impostazioni">Impostazioni</Link>.</p></div>
        {shown.length > 0 && <div className="panel"><h2 className="panel-title">Ultime foto</h2><div className="strip">{shown.slice(0, 6).map((p) => <Link key={p.id} to="/foto"><img src={photoUrl(p.path)} alt={p.cap || p.label || 'Foto'} loading="lazy" /></Link>)}</div></div>}
        <div className="panel"><h2 className="panel-title">Il viaggio</h2>
          {t.info.flyOut && <p><b>Andata:</b> {t.info.flyOut}</p>}{t.info.flyBack && <p><b>Ritorno:</b> {t.info.flyBack}</p>}{t.info.car && <p><b>Auto:</b> {t.info.car}</p>}
          <p><b>Chi viene:</b> {t.members.join(', ') || '—'}</p>{t.info.budget ? <p><b>Budget:</b> {eur(t.info.budget)} a testa</p> : null}
          <p className="links"><Link to="/impostazioni">Modifica i dati del viaggio</Link></p></div>
      </aside>
    </div>
  </section>
}
