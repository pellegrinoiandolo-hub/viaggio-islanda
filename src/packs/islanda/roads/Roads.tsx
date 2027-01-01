import { useEffect, useState } from 'react'
import { useStore } from '../../../core/store'
import { fold, longTime } from '../../../core/util'
import { ROADS, loadRoads, roadState, savedRoads, type Road, type Roads as All } from './data'
import './roads.css'

const Row = ({ num, name, r }: { num?: string; name: string; r?: Road }) => { const s = roadState(r)
  return <li><span>{num && <b>{num}</b>}{name}</span><span data-level={String(s.level)}>{s.text}</span></li> }

function Group({ title, hint, list, by }: { title: string; hint: string; list: (typeof ROADS)[number][2]; by: All['by'] }) {
  const rows = list.map(([id, num, name]) => ({ id, num, name, r: by[id], level: roadState(by[id]).level })), open = rows.filter((x) => x.level === 0), rest = rows.filter((x) => x.level !== 0), shut = rest.filter((x) => x.level === 2).length
  return <section><h2>{title}</h2>{hint && <p className="mu">{hint}</p>}
    <p>{!rest.length ? 'Tutto libero.' : shut ? `${shut === 1 ? '1 tratto chiuso' : shut + ' tratti chiusi'} su ${rows.length}.` : 'Nessun tratto segnato come chiuso, ma leggete gli avvisi.'}</p>
    {rest.length > 0 && <ul className="roads">{rest.map((x) => <Row key={x.id} {...x} />)}</ul>}
    {rest.length > 0 && open.length > 0 && <details><summary>{open.length === 1 ? '1 tratto libero' : open.length + ' tratti liberi'}</summary><ul className="roads">{open.map((x) => <Row key={x.id} {...x} />)}</ul></details>}
  </section>
}

export default function Roads() {
  const [res, setRes] = useState<All>(), [bad, setBad] = useState(false), [q, setQ] = useState(''), { offline } = useStore()
  useEffect(() => {
    let on = true
    savedRoads().then((x) => { if (on && x) setRes((now) => now ?? x) })
    loadRoads().then((x) => { if (on) { setRes(x); setBad(false) } }, () => { if (on) setBad(true) })
    return () => { on = false }
  }, [offline]) // si riprova quando torna la rete
  const old = bad || (res && Date.now() - res.of > 3 * 36e5), word = fold(q), found = res && word.length > 1 ? Object.entries(res.by).filter(([, r]) => fold(r.name).includes(word)) : null
  return <div className="body"><h1>Strade</h1>
    <p>Quali strade sono aperte adesso, dai dati ufficiali islandesi. Guardatele la mattina prima di partire, soprattutto per gli altipiani.</p>
    {!res ? <p role="status">{bad ? 'Stato delle strade non disponibile. Serve la rete, oppure chiamate il 1777.' : 'Carico lo stato delle strade…'}</p> : <>
      <p role="status" className={old ? 'warn' : 'mu'}>{old ? 'Dati non aggiornati, di ' : 'Aggiornato '}{longTime(res.of)}.{old && ' Le strade possono essere cambiate: chiamate il 1777.'}</p>
      <label className="field find"><span>Cerca una strada in tutta l'Islanda</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" /></label>
      {found ? <section><h2>{found.length ? 'Strade trovate' : 'Nessuna strada trovata'}</h2>
        {found.length ? <ul className="roads">{found.slice(0, 40).map(([id, r]) => <Row key={id} name={r.name} r={r} />)}</ul> : <p>Provate con il nome islandese, per esempio Kjalvegur.</p>}
        {found.length > 40 && <p className="mu">Altre {found.length - 40}: scrivete un nome più preciso.</p>}</section>
        : <div className="road-groups">{ROADS.map(([title, hint, list]) => <Group key={title} title={title} hint={hint} list={list} by={res.by} />)}</div>}</>}
    <div className="row"><a className="btn quiet" href="tel:1777">Chiama il 1777</a><a className="btn quiet" href="https://umferdin.is/en" target="_blank" rel="noopener noreferrer">Mappa ufficiale</a></div>
    <p className="mu">Fonte: Vegagerðin, l'ente stradale islandese (CC BY 4.0). Se un cartello sulla strada dice altro, vale il cartello. Uscire dalle strade è vietato.</p>
  </div>
}
