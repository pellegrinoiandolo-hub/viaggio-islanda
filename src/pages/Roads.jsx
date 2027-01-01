import { useEffect, useState } from 'react'
import { ROADS, loadRoads, roadState, savedRoads } from '../lib/roads.js'

const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ð/g, 'd').replace(/þ/g, 'th').replace(/æ/g, 'ae')
const LEVEL = { 0: 'ok', 1: 'care', 2: 'shut' }

const Row = ({ num, name, r }) => { const s = roadState(r)
  return <li className={'road' + (num ? ' num' : '')}><span>{num && <b className="road-n">{num}</b>}{name}</span><span className={'road-s ' + (LEVEL[s.level] || '')}>{s.text}</span></li> }

function Group({ title, hint, list, by }) {
  const rows = list.map(([id, num, name]) => ({ id, num, name, r: by[id], level: roadState(by[id]).level }))
  const open = rows.filter((x) => x.level === 0), rest = rows.filter((x) => x.level !== 0), shut = rest.filter((x) => x.level === 2).length
  return <div className="panel"><h2 className="panel-title">{title}</h2>
    {hint && <p className="note">{hint}</p>}
    <p>{!rest.length ? 'Tutto libero.' : shut ? (shut === 1 ? '1 tratto chiuso' : shut + ' tratti chiusi') + ` su ${rows.length}.` : 'Nessun tratto segnato come chiuso, ma leggete gli avvisi.'}</p>
    {rest.length > 0 && <ul className="plain roads">{rest.map((x) => <Row key={x.id} {...x} />)}</ul>}
    {rest.length > 0 && open.length > 0 && <details className="more"><summary>{open.length === 1 ? '1 tratto libero' : open.length + ' tratti liberi'}</summary><ul className="plain roads">{open.map((x) => <Row key={x.id} {...x} />)}</ul></details>}
  </div>
}

export default function Roads() {
  const [res, setRes] = useState(savedRoads), [err, setErr] = useState(false), [q, setQ] = useState('')
  useEffect(() => {
    let alive = true
    loadRoads().then((x) => alive && setRes(x)).catch(() => alive && setErr(true))
    return () => { alive = false }
  }, [])
  const old = err || (res && Date.now() - res.of > 3 * 36e5)
  const found = res && q.trim().length > 1 ? Object.entries(res.by).filter(([, r]) => plain(r.name).includes(plain(q.trim()))) : []

  return <section className="page">
    <header className="page-head"><div><h1>Strade</h1>
      <p className="lede">Quali strade sono aperte adesso, dai dati ufficiali islandesi. Guardatele la mattina prima di partire, soprattutto per gli altipiani.</p></div></header>
    {!res ? <p className="note" role="status">{err ? 'Stato delle strade non disponibile. Serve la rete, oppure chiamate il 1777.' : 'Carico lo stato delle strade…'}</p> : <>
      <p className={old ? 'meteo-warn' : 'note'} role="status">{old ? 'Dati non aggiornati, di ' : 'Aggiornato '}{new Date(res.of).toLocaleString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.{old ? ' Le strade possono essere cambiate: chiamate il 1777.' : ''}</p>
      <div className="filters"><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca un'altra strada" aria-label="Cerca una strada in tutta l'Islanda" /></div>
      {q.trim().length > 1 ? <div className="panel"><h2 className="panel-title">{found.length ? 'Strade trovate' : 'Nessuna strada trovata'}</h2>
        {found.length ? <ul className="plain roads">{found.slice(0, 40).map(([id, r]) => <Row key={id} name={r.name} r={r} />)}</ul> : <p className="note">Provate con il nome islandese, per esempio Kjalvegur.</p>}
        {found.length > 40 && <p className="note">Altre {found.length - 40}: scrivete un nome più preciso.</p>}</div>
        : <div className="roads-grid">{ROADS.map(([title, hint, list]) => <Group key={title} title={title} hint={hint} list={list} by={res.by} />)}</div>}
    </>}
    <p className="note">Fonte: Vegagerðin, l'ente stradale islandese (CC BY 4.0). Se un cartello sulla strada dice altro, vale il cartello. Uscire dalle strade è vietato.</p>
    <p className="links"><a href="https://umferdin.is/en" target="_blank" rel="noopener noreferrer">Mappa ufficiale</a><a href="tel:1777">Chiama il 1777</a></p>
  </section>
}
