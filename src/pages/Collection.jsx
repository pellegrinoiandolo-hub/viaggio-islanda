import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useTrip } from '../lib/store.jsx'
import { COLS } from '../lib/schema.js'
import Card, { Editor } from '../components/Card.jsx'
import TripMap from '../components/Map.jsx'
import { dayNum, eur, today, ymd } from '../lib/util.js'

function Costs({ t }) {
  const C = t.byCol.costs || [], m = t.members, n = m.length || 1
  const ev = (c) => c.cur === 'ISK' ? (+c.amount || 0) / t.rate : (+c.amount || 0)
  const tot = C.reduce((s, c) => s + ev(c), 0), share = tot / n
  const paid = Object.fromEntries(m.map((x) => [x, 0])); C.forEach((c) => { if (c.payer in paid) paid[c.payer] += ev(c) })
  const bal = m.map((x) => [x, paid[x] - share])
  const cats = {}; C.forEach((c) => { const k = c.cat || 'Altro'; cats[k] = (cats[k] || 0) + ev(c) }); const cmax = Math.max(1, ...Object.values(cats))
  const deb = bal.filter((b) => b[1] < -0.5).map((b) => [...b]).map(([a, v]) => [a, -v]), cre = bal.filter((b) => b[1] > 0.5).map((b) => [...b]), mv = []
  let i = 0, j = 0
  while (i < deb.length && j < cre.length) { const x = Math.min(deb[i][1], cre[j][1]); mv.push(`${deb[i][0]} dà ${eur(x)} a ${cre[j][0]}`); deb[i][1] -= x; cre[j][1] -= x; if (deb[i][1] < 0.5) i++; if (cre[j][1] < 0.5) j++ }
  const b = +t.info.budget || 0
  return <div className="summary">
    <div className="figure"><b>{eur(tot)}</b><span>speso in tutto</span></div>
    <div className="figure"><b>{eur(share)}</b><span>a testa{b ? ' su ' + eur(b) : ''}</span>{b > 0 && <div className="bar"><i style={{ width: Math.min(100, share / b * 100) + '%' }} /></div>}</div>
    <div className="panel"><h3>Saldi</h3>{bal.length ? bal.map(([x, v]) => <div className="bal" key={x}><span>{x}</span><span className="note">ha pagato {eur(paid[x])}</span>{Math.abs(v) < 0.5 ? <b>{eur(0)}</b> : <b className={v > 0 ? 'pos' : 'neg'}>{v > 0 ? '+' : ''}{eur(v)}</b>}</div>) : <p className="note">Aggiungi i partecipanti in Impostazioni.</p>}
      <div className="moves">{mv.length ? mv.map((x) => <p key={x}>{x}</p>) : <p className="note">Siete in pari.</p>}</div></div>
    <div className="panel"><h3>Per categoria</h3>{Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([k, v]) => <div className="bal" key={k}><span>{k}</span><div className="bar"><i style={{ width: v / cmax * 100 + '%' }} /></div><b>{eur(v)}</b></div>)}{!C.length && <p className="note">Nessuna spesa ancora.</p>}</div>
  </div>
}

function Tasks({ t }) {
  const T = t.byCol.tasks || [], done = T.filter((x) => x.done).length
  return <div className="summary"><div className="figure"><b>{done} di {T.length}</b><span>cose fatte</span><div className="bar"><i style={{ width: (T.length ? done / T.length * 100 : 0) + '%' }} /></div></div>
    <div className="figure"><b>{eur(T.reduce((a, x) => a + (+x.cost || 0), 0) / (t.members.length || 1))}</b><span>costo previsto a testa</span></div></div>
}

export default function Collection({ col }) {
  const t = useTrip(), s = COLS[col], loc = useLocation()
  const [q, setQ] = useState(''), [who, setWho] = useState(''), [sort, setSort] = useState(s.sorts?.[0][0] || 'o'), [newId, setNewId] = useState(null)
  const all = t.byCol[col] || []
  const hash = decodeURIComponent(loc.hash.slice(1))
  useEffect(() => { if (hash) setTimeout(() => document.getElementById(hash)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 120) }, [hash, all.length])

  const rows = useMemo(() => {
    let r = all.map((d) => ({ d, i: all.indexOf(d) }))
    if (who && s.who) r = r.filter(({ d }) => d[s.who] === who || d[s.who] === 'Tutti')
    const ql = q.trim().toLowerCase(); if (ql) r = r.filter(({ d }) => JSON.stringify(d).toLowerCase().includes(ql))
    const nv = (id) => t.votes.filter((v) => v.col === col && v.item === id).length
    if (sort === 'v') r.sort((a, b) => nv(b.d.id) - nv(a.d.id))
    else if (sort === 'day') r.sort((a, b) => dayNum(a.d.day) - dayNum(b.d.day) || a.d.o - b.d.o)
    else if (sort !== 'o') r.sort((a, b) => String(a.d[sort] || '~').localeCompare(String(b.d[sort] || '~')) || a.d.o - b.d.o)
    return r
  }, [all, q, who, sort, t.votes, col, s.who])
  const group = ['cat', 'area', 'day'].includes(sort) ? sort : null

  async function add() {
    const d = {}
    if (col === 'days') { const l = [...all].reverse().find((x) => x.date); if (l) { const dt = new Date(l.date + 'T12:00'); dt.setDate(dt.getDate() + 1); d.date = ymd(dt) } }
    if (col === 'stays') d.status = 'Idea'; if (col === 'pack') d.who = 'Tutti'; if (col === 'costs') { d.cur = 'EUR'; d.date = today(); if (t.me) d.payer = t.me } if (col === 'ideas' && t.me) d.by = t.me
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
    {col === 'places' && <div className="panel map-panel"><TripMap places={all} /></div>}
    <div className="filters">
      <input type="search" placeholder={'Cerca in ' + s.title.toLowerCase()} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cerca" />
      {s.who && <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Filtra per persona"><option value="">Tutti</option>{t.members.map((m) => <option key={m}>{m}</option>)}</select>}
      {s.sorts && <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Ordina">{s.sorts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}
    </div>
    <div className={s.rows ? 'rows' : col === 'days' ? 'days' : 'grid'}>
      {rows.map(({ d, i }) => {
        const g = group ? (d[group] || (group === 'day' ? 'Senza giorno' : 'Altro')) : null, head = g !== null && g !== last; last = g
        return <FragmentWithHead key={d.id} head={head ? g : null}><Card col={col} d={d} i={i} highlight={hash === d.id} /></FragmentWithHead>
      })}
      {!rows.length && <div className="empty">{q ? 'Nessun risultato per questa ricerca.' : who ? 'Niente per questa persona.' : 'Ancora vuoto. Aggiungi la prima voce con il pulsante qui sopra.'}</div>}
    </div>
    {newItem && <Editor col={col} d={newItem} onClose={() => setNewId(null)} />}
  </section>
}
const FragmentWithHead = ({ head, children }) => <>{head && <h2 className="group">{head}</h2>}{children}</>
