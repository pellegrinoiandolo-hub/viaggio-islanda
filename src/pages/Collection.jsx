import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTrip } from '../lib/store.jsx'
import { COLS } from '../lib/schema.js'
import Card, { Editor } from '../components/Card.jsx'
import TripMap from '../components/Map.jsx'
import { calm, dayNum, eur, today, ymd } from '../lib/util.js'
import { exportXlsx, inEur, settle } from '../lib/costs.js'

function Costs({ t }) {
  const C = t.byCol.costs || [], m = t.members
  const { tot, paid, owed, bal, moves } = settle(C, m, t.rate)
  const cats = {}; C.forEach((c) => { const k = c.cat || 'Altro'; cats[k] = (cats[k] || 0) + inEur(c, t.rate) }); const cmax = Math.max(1, ...Object.values(cats))
  const b = +t.info.budget || 0, mine = t.me in owed, share = mine ? owed[t.me] : tot / (m.length || 1)
  return <div className="summary costs">
    <div className="figure"><b>{eur(tot)}</b><span>speso in tutto</span></div>
    <div className="figure"><b>{eur(share)}</b><span>{mine ? 'la tua parte' : 'in media a testa'}{b ? ' su ' + eur(b) : ''}</span>{b > 0 && <div className={'bar' + (share > b ? ' over' : ' data')}><i style={{ scale: Math.min(100, share / b * 100) + '% 1' }} /></div>}</div>
    <div className="panel balances"><h2 className="sub">Saldi</h2>{bal.length ? bal.map(([x, v]) => <div className="bal two" key={x}><span className="bal-who"><span>{x}</span><span className="note">ha pagato {eur(paid[x])}, sua parte {eur(owed[x])}</span></span>{Math.abs(v) < 0.5 ? <b>{eur(0)}</b> : <b className={v > 0 ? 'pos' : 'neg'}>{v > 0 ? '+' : ''}{eur(v)}</b>}</div>) : <p className="note">Aggiungi i partecipanti in Impostazioni.</p>}
      <div className="moves">{moves.length ? moves.map(([a, c, x]) => <p key={a + c}>{a} dà {eur(x)} a {c}</p>) : <p className="note">Siete in pari.</p>}</div></div>
    <div className="panel"><h2 className="sub">Per categoria</h2>{Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([k, v]) => <div className="bal" key={k}><span>{k}</span><div className="bar data"><i style={{ scale: v / cmax * 100 + '% 1' }} /></div><b>{eur(v)}</b></div>)}{!C.length && <p className="note">Nessuna spesa ancora.</p>}</div>
  </div>
}

function Export({ t }) {
  const [busy, setBusy] = useState(false)
  async function xlsx() {
    setBusy(true)
    try { await exportXlsx(t.byCol.costs, t.members, t.rate, t.info.name || 'Islanda 2027') } catch (e) { t.say('Esportazione non riuscita: ' + e.message) }
    setBusy(false)
  }
  return <button className="btn-quiet" onClick={xlsx} disabled={busy}>{busy ? 'Preparo il file…' : 'Esporta in Excel'}</button>
}

function Tasks({ t }) {
  const T = t.byCol.tasks || [], done = T.filter((x) => x.done).length
  return <div className="summary"><div className="figure"><b>{done} di {T.length}</b><span>cose fatte</span><div className="bar"><i style={{ scale: (T.length ? done / T.length * 100 : 0) + '% 1' }} /></div></div>
    <div className="figure"><b>{eur(T.reduce((a, x) => a + (+x.cost || 0), 0) / (t.members.length || 1))}</b><span>costo previsto a testa</span></div></div>
}

export default function Collection({ col }) {
  const t = useTrip(), s = COLS[col], loc = useLocation()
  const [gemOnly, setGemOnly] = useState(false), [q, setQ] = useState(''), [who, setWho] = useState(''), [sort, setSort] = useState(s.sorts?.[0][0] || 'o'), [newId, setNewId] = useState(null)
  const all = t.byCol[col] || []
  const hash = decodeURIComponent(loc.hash.slice(1)), days = (col === 'places' && t.byCol.days) || []
  const [day, setDay] = useState(() => days.findIndex((d) => d.date === today()) + 1) // during the trip start from today; 0: every day, 99: none
  useEffect(() => { if (hash) setDay(0) }, [hash]) // a link to a place shows it, whatever its day
  useEffect(() => { if (hash) setTimeout(() => document.getElementById(hash)?.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }), 120) }, [hash, all.length])

  const rows = useMemo(() => {
    let r = all.map((d) => ({ d, i: all.indexOf(d) }))
    if (who && s.who) r = r.filter(({ d }) => d[s.who] === who || d[s.who] === 'Tutti')
    if (day) r = r.filter(({ d }) => dayNum(d.day) === day)
    if (gemOnly) r = r.filter(({ d }) => d.gem)
    const ql = q.trim().toLowerCase(); if (ql) r = r.filter(({ d }) => JSON.stringify(d).toLowerCase().includes(ql))
    const nv = (id) => t.votes.filter((v) => v.col === col && v.item === id).length
    if (sort === 'v') r.sort((a, b) => nv(b.d.id) - nv(a.d.id))
    else if (sort === 'day') r.sort((a, b) => dayNum(a.d.day) - dayNum(b.d.day) || a.d.o - b.d.o)
    else if (sort !== 'o') {
      const opts = s.f.find((f) => f[0] === sort && f[2] === 'sel')?.[3], rank = (v) => { const n = opts ? opts.indexOf(v) : -1; return n < 0 ? 999 : n }
      r.sort((a, b) => (opts ? rank(a.d[sort]) - rank(b.d[sort]) : 0) || String(a.d[sort] || '~').localeCompare(String(b.d[sort] || '~')) || a.d.o - b.d.o)
    }
    return r
  }, [all, q, who, sort, t.votes, col, s.who, gemOnly, day])
  const group = ['cat', 'area', 'day'].includes(sort) ? sort : null

  async function add() {
    const d = {}
    if (col === 'days') { const l = [...all].reverse().find((x) => x.date); if (l) { const dt = new Date(l.date + 'T12:00'); dt.setDate(dt.getDate() + 1); d.date = ymd(dt) } }
    if (col === 'stays') d.status = 'Idea'; if (col === 'pack') d.who = 'Tutti'; if (col === 'shop') { d.who = 'Tutti'; d.cat = 'Prima di partire' } if (col === 'costs') { d.cur = 'EUR'; d.date = today(); if (t.me) d.payer = t.me } if (col === 'ideas' && t.me) d.by = t.me
    if (day && day < 99) d.day = 'Giorno ' + day // otherwise the filter would hide it
    setNewId(await t.add(col, d))
  }
  const newItem = newId && all.find((x) => x.id === newId)
  let last = null
  return <section className="page">
    <header className="page-head">
      <div><h1>{s.title}</h1><p className="lede">{s.intro}</p></div>
      <button className="btn" onClick={add}>{s.add}</button>
    </header>
    {col === 'costs' && <Costs t={t} />}{col === 'tasks' && <Tasks t={t} />}
    {col === 'places' && <div className="panel map-panel"><TripMap places={all} highlightDay={day && day < 99 ? day : null} /><p className="note">Numeri: le tappe dei giorni. Rombi gialli: le chicche. <Link to="/mappa">Mappa completa con sentieri e servizi</Link></p></div>}
    <div className="filters">
      <input type="search" placeholder="Cerca" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cerca" />
      {s.who && <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Filtra per persona"><option value="">Tutti</option>{t.members.map((m) => <option key={m}>{m}</option>)}</select>}
      {days.length > 0 && <select className="day-pick" value={day} onChange={(e) => setDay(+e.target.value)} aria-label="Giorno"><option value={0}>Tutti i giorni</option>{days.map((d, i) => <option key={d.id} value={i + 1}>Giorno {i + 1}{d.title ? ': ' + d.title : ''}</option>)}<option value={99}>Fuori programma</option></select>}
      {col === 'places' && <label className="chk-inline"><input type="checkbox" checked={gemOnly} onChange={(e) => setGemOnly(e.target.checked)} /> Solo chicche</label>}
      {s.sorts && <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Ordina">{s.sorts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}
      {col === 'costs' && all.length > 0 && <Export t={t} />}
    </div>
    <div className={s.rows ? 'rows' : col === 'days' ? 'days' : 'grid'}>
      {!group && !s.rows && rows.length > 0 && <h2 className="sr">Elenco</h2>}
      {rows.map(({ d, i }) => {
        const g = group ? (d[group] || (group === 'day' ? 'Senza giorno' : 'Altro')) : null, head = g !== null && g !== last; last = g
        return <FragmentWithHead key={d.id} head={head ? g : null}><Card col={col} d={d} i={i} highlight={hash === d.id} /></FragmentWithHead>
      })}
      {!rows.length && <div className="empty">{q ? 'Nessun risultato per questa ricerca.' : who ? 'Niente per questa persona.' : day || gemOnly ? 'Nessun luogo con questi filtri.' : 'Ancora vuoto. Aggiungi la prima voce con il pulsante qui sopra.'}</div>}
    </div>
    {newItem && <Editor col={col} d={newItem} fresh onClose={() => setNewId(null)} />}
  </section>
}
const FragmentWithHead = ({ head, children }) => <>{head && <h2 className="group">{head}</h2>}{children}</>
