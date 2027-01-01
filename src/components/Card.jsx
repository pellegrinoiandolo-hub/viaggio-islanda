import { useRef, useState } from 'react'
import { photoUrl, useTrip } from '../lib/store.jsx'
import { COLS } from '../lib/schema.js'
import { Chip, Confirm, Cover, Ext, Field, Lightbox, Linkify, PhotoButton, Sheet } from './ui.jsx'
import { Link } from 'react-router-dom'
import { daylight, dayPoint, hm } from '../lib/sun.js'
import { dayNum, eur, fdate, gq, imgSrc, isk, lines, routeLink, variantStops } from '../lib/util.js'

export function photosFor(col, d, i, photos, places = []) {
  if (col === 'days') {
    const n = i + 1
    return photos.filter((p) => (p.col === 'days' && p.item === d.id) || (p.col === 'places' && dayNum(places.find((x) => x.id === p.item)?.day) === n))
  }
  return photos.filter((p) => p.col === col && p.item === d.id)
}
export function dayCover(d, i, places) {
  const pl = places.filter((p) => dayNum(p.day) === i + 1)
  const withImg = pl.find((p) => imgSrc(p.img))
  return { img: withImg?.img, credit: withImg?.credit, sceneKind: (pl.find((p) => p.scene) || {}).scene }
}

const Lines = ({ t, as = 'ul' }) => { const l = lines(t); if (!l.length) return null; const T = as; return <T>{l.map((s, i) => <li key={i}><Linkify text={s} /></li>)}</T> }
const Paras = ({ t, cls }) => lines(t).map((s, i) => <p key={i} className={cls}><Linkify text={s} /></p>)
const More = ({ t, label = 'Approfondisci' }) => lines(t).length > 0 && <details className="more"><summary>{label}</summary><Paras t={t} /></details>

const ALL = { pack: 'Valigia pronta, non manca niente', tasks: 'Tutto prenotato, si può partire' } // said once, when the last one is ticked

/* The 24 hours of a day as its sky: night, twilight, light. The same times are written above it, so it is hidden from screen readers. */
function Sky({ d, l }) {
  const pc = (t) => (t.getUTCHours() + t.getUTCMinutes() / 60) / 24 * 100
  const r = l.rise && pc(l.rise), s = l.set && pc(l.set)
  if (!(r < s)) return null // the sun does not rise, or sets after midnight: the words say it better
  const [a, b] = l.dark ? l.dark.map(pc) : [], N = 'var(--sky-night)', T = 'var(--sky-dusk)', G = 'var(--sky-gold)', D = 'var(--sky-day)'
  const stops = [...(!l.dark ? [T + ' 0'] : a > b ? [N + ' 0', `${N} ${b}%`] : [T + ' 0', `${N} ${a}%`, `${N} ${b}%`]),
    `${G} ${r}%`, `${D} ${r + 6}%`, `${D} ${s - 6}%`, `${G} ${s}%`, ...(a > b ? [`${N} ${a}%`] : [T + ' 100%'])]
  const now = new Date()
  return <div className="sky" aria-hidden="true"><div style={{ background: `linear-gradient(90deg, ${stops})` }}>{d.date === now.toISOString().slice(0, 10) && <i style={{ left: pc(now) + '%' }} />}</div>
    <p>{[0, 6, 12, 18, 24].map((h) => <span key={h}>{h}</span>)}</p></div>
}

/* Number and title of a day; the disc is the one used on the map. */
export function DayHead({ d, i, as: H = 'h3' }) {
  return <div className="day-head"><span className="day-n" aria-hidden="true">{i + 1}</span><div>
    <p className="kicker">{d.date ? <><span className="sr">Giorno {i + 1}, </span>{fdate(d.date, { weekday: 'long', day: 'numeric', month: 'long' })}</> : 'Giorno ' + (i + 1)}</p>
    <H className="title">{d.title || 'Senza titolo'}</H></div></div>
}

export function DayBody({ d, i, as, bare }) { // bare: the title is already in the cover
  const t = useTrip(), r = routeLink(d.route)
  const pt = dayPoint(t.byCol.places || [], i + 1), l = daylight(d.date, pt.lat, pt.lon)
  return <>
    {!bare && <DayHead d={d} i={i} as={as} />}
    <div className="chips"><Chip k="Notte" v={d.base} /><Chip k="Guida" v={d.drive} /></div>
    {l && <p className="sun"><span>Alba <b>{hm(l.rise)}</b></span><span>Tramonto <b>{hm(l.set)}</b></span><span><b>{Math.floor(l.hours)} h {String(Math.round(l.hours % 1 * 60)).padStart(2, '0')}</b> di luce</span>
      <Link to="/aurora">{l.dark ? 'Buio dalle ' + hm(l.dark[0]) + ' alle ' + hm(l.dark[1]) : 'Niente buio, cielo chiaro tutta notte'}</Link></p>}
    {l && <Sky d={d} l={l} />}
    <Lines t={d.stops} as="ol" />
    <Paras t={d.notes} cls="note" />
    <div className="links">{r && <a href={r} target="_blank" rel="noopener noreferrer">Percorso su Google Maps</a>}{d.base && <a href={gq(d.base + ', Iceland')} target="_blank" rel="noopener noreferrer">Dove si dorme</a>}</div>
  </>
}

function Body({ col, d, i, members, rate, places }) {
  switch (col) {
    case 'days': return <DayBody d={d} i={i} />
    case 'places': return <>
      <p className="kicker">{[d.day, d.area].filter(Boolean).join(', ')}</p><h3 className="title">{d.name || 'Senza nome'} {d.gem && <span className="badge gem">Chicca</span>}</h3>
      <div className="chips"><Chip k="Tempo" v={d.time} /><Chip k="Quando" v={d.best} /><Chip k="Parcheggio" v={d.parking} /></div>
      {d.desc && <p className="prose"><Linkify text={d.desc} /></p>}<Lines t={d.tips} /><More t={d.more} />
      <div className="links"><a href={d.lat && d.lon ? gq(d.lat + ',' + d.lon) : gq((d.name || '') + ', Iceland')} target="_blank" rel="noopener noreferrer">Apri in Google Maps</a>
        {d.lat && d.lon && <Link to={dayNum(d.day) < 99 ? '/mappa?g=' + dayNum(d.day) : '/mappa'}>Sulla mappa</Link>}<Ext href={d.link}>Sito ufficiale</Ext><Ext href={d.src}>Fonte</Ext></div></>
    case 'hikes': return <>
      <p className="kicker">{[d.day, d.area].filter(Boolean).join(', ')}</p>
      <h3 className="title">{d.name || 'Senza nome'} {d.level && <span className={'badge lv-' + d.level}>{d.level}</span>}</h3>
      <div className="chips"><Chip k="Km" v={d.km} /><Chip k="Dislivello" v={d.gain ? d.gain + ' m' : ''} /><Chip k="Durata" v={d.hours} /><Chip k="Partenza" v={d.start} /></div>
      {d.need && <p><b>Serve:</b> <Linkify text={d.need} /></p>}
      {lines(d.safety).length > 0 && <div className="safety"><Paras t={d.safety} /></div>}<Paras t={d.notes} cls="prose" /><More t={d.more} />
      <div className="links"><a href={d.lat && d.lon ? gq(d.lat + ',' + d.lon) : gq((d.start || d.name || '') + ', Iceland')} target="_blank" rel="noopener noreferrer">Partenza su Google Maps</a><Ext href={d.link}>Dettagli del sentiero</Ext></div></>
    case 'stays': { const n = members.length || 4, pp = d.price && d.nights ? d.price / n / d.nights : 0
      return <>
        <p className="kicker">{d.area}</p>
        <h3 className="title">{d.name || 'Senza nome'} <span className={'badge st-' + (d.status || 'Idea')}>{d.status || 'Idea'}</span></h3>
        <div className="chips"><Chip k="Tipo" v={d.type} /><Chip k="Notti" v={d.nights} /><Chip k="Totale" v={d.price ? eur(d.price) : ''} />{pp > 0 && <Chip k="A testa per notte" v={eur(pp)} />}<Chip k="Check-in" v={d.checkin} /></div>
        <Paras t={d.notes} cls="prose" />
        <div className="links"><Ext href={d.link}>Apri il link</Ext>{d.addr && <a href={gq(d.addr)} target="_blank" rel="noopener noreferrer">{d.addr}</a>}</div></> }
    case 'tasks': return <div className="row-main"><b>{d.text || 'Senza titolo'}</b>{d.notes && <span className="note"><Linkify text={d.notes} /></span>}
      <div className="chips"><Chip k="Chi" v={d.who} /><Chip k="Entro" v={fdate(d.due)} /><Chip k="Costo" v={d.cost ? eur(d.cost) : ''} /><Ext href={d.link}>Link</Ext></div></div>
    case 'pack': return <div className="row-main"><span>{d.item || 'Oggetto'}</span>{d.who && d.who !== 'Tutti' && <span className="note">{d.who}</span>}</div>
    case 'costs': { const sp = lines(d.split).filter((x) => members.includes(x))
      return <div className="row-cost"><div><b>{d.desc || 'Spesa'}</b><span className="note">{[d.payer || '?', d.cat || 'Altro', fdate(d.date)].filter(Boolean).join(', ')}</span>
      {sp.length > 0 && sp.length < members.length && <span className="note">Divisa tra {sp.join(', ')}</span>}</div>
      <div className="amt">{d.cur === 'ISK' ? isk(d.amount) : eur(d.amount)}{d.cur === 'ISK' && <small>circa {eur((+d.amount || 0) / rate)}</small>}</div></div> }
    case 'variants': { const n = variantStops(d, places).length
      return <>
        <p className="kicker">{d.when}</p><h3 className="title">{d.name || 'Senza nome'}</h3>
        {d.swap && <p><b>Cambia:</b> <Linkify text={d.swap} /></p>}<Lines t={d.plan} as="ol" />
        {(lines(d.pros).length > 0 || lines(d.cons).length > 0) && <div className="pc"><div><h4>A favore</h4><Lines t={d.pros} /></div><div><h4>Contro</h4><Lines t={d.cons} /></div></div>}
        <div className="links">{n > 1 && <Link to={'/mappa?v=' + d.id}>Vedi sulla mappa</Link>}<Ext href={d.src}>Fonte</Ext></div></> }
    case 'shop': return <div className="row-main"><b>{d.item || 'Senza nome'}</b>{d.why && <span className="note"><Linkify text={d.why} /></span>}
      <div className="chips"><Chip k="Dove" v={d.where} /><Chip k="Prezzo" v={d.price} /><Chip k="Per" v={d.who} /><Ext href={d.link}>Link</Ext></div></div>
    case 'guide': return <><h3 className="title">{d.title || 'Senza titolo'}</h3><Lines t={d.body} /></>
    case 'contacts': { const tel = String(d.phone || '').replace(/[^\d+]/g, '')
      return <><p className="kicker">{d.role}</p><h3 className="title">{d.name || 'Contatto'}</h3>
        {d.phone && <p className="big-link"><a href={'tel:' + tel}>{d.phone}</a></p>}{d.email && <p className="note">{d.email}</p>}<Paras t={d.notes} cls="note" />
        {d.addr && <div className="links"><a href={gq(d.addr)} target="_blank" rel="noopener noreferrer">{d.addr}</a></div>}</> }
    case 'ideas': return <><p className="prose" style={{ marginTop: 0 }}><Linkify text={d.text} /></p>{d.by && <p className="note">Proposta da {d.by}</p>}</>
    default: return null
  }
}

export default function Card({ col, d, i, highlight }) {
  const t = useTrip(), s = COLS[col]
  const [edit, setEdit] = useState(false), [lb, setLb] = useState(null)
  const places = t.byCol.places || []
  const ph = photosFor(col, d, i, t.photos, places)
  const vs = t.votes.filter((v) => v.col === col && v.item === d.id), mine = vs.some((v) => v.member === t.me)
  const dc = col === 'days' ? dayCover(d, i, places) : { img: d.img, credit: d.credit, sceneKind: d.scene }
  const dim = d.done || d.status === 'Scartato'
  const tools = <div className="tools">
    {s.votes && <button className={'vote' + (mine ? ' mine' : '')} onClick={() => t.vote(col, d.id)} aria-pressed={mine} aria-label={`${vs.length} voti, vota`}>▲ {vs.length}</button>}
    <button className="btn-quiet" onClick={() => setEdit(true)}>Modifica</button>
  </div>

  if (s.rows) return <div id={d.id} className={'row' + (dim ? ' dim' : '') + (highlight ? ' hit' : '')}>
    {'done' in Object.fromEntries(s.f.map((x) => [x[0], 1])) && <input type="checkbox" className="tick" checked={!!d.done} aria-label={s.f[0][1] + ': ' + (d.item || d.text || 'senza nome')} onChange={(e) => t.put(col, d.id, { done: e.target.checked }, undefined, e.target.checked && t.byCol[col].every((x) => x.done || x.id === d.id) ? ALL[col] : undefined)} />}
    <Body col={col} d={d} i={i} members={t.members} rate={t.rate} places={places} />
    {col === 'costs' && ph.length > 0 && <button className="receipt" onClick={() => setLb(0)} aria-label={'Scontrino di ' + (d.desc || 'questa spesa')}><img src={photoUrl(ph[0].path)} alt="" loading="lazy" /></button>}
    {tools}{edit && <Editor col={col} d={d} onClose={() => setEdit(false)} />}
    {lb != null && <Lightbox list={ph} index={lb} onClose={() => setLb(null)} />}
  </div>

  return <article id={d.id} className={'card' + (dim ? ' dim' : '') + (highlight ? ' hit' : '') + (col === 'days' ? ' card-day' : '')}>
    {s.cover && <Cover photos={ph} {...dc} seed={d.id} title={d.name || d.title} onOpen={() => setLb(0)} />}
    <div className="card-body">{col !== 'days' && tools}<Body col={col} d={d} i={i} members={t.members} rate={t.rate} places={places} />
      {vs.length > 0 && <p className="voters">Voti: {vs.map((v) => v.member).join(', ')}</p>}
      {s.cover && <div className="card-foot"><PhotoButton target={{ col, item: d.id, label: d.name || d.title || '' }} />{col === 'days' && tools}</div>}
    </div>
    {edit && <Editor col={col} d={d} onClose={() => setEdit(false)} />}
    {lb != null && <Lightbox list={ph} index={lb} onClose={() => setLb(null)} />}
  </article>
}

/* `fresh`: the item was created to be filled in here; closed without writing anything, it goes away. */
export function Editor({ col, d, onClose, fresh }) {
  const t = useTrip(), s = COLS[col], first = useRef(d), photo = useRef(false)
  const close = () => { if (fresh && !photo.current && s.f.every(([k]) => (d[k] ?? '') === (first.current[k] ?? ''))) t.del(col, d.id, true); onClose() }
  return <Sheet title={fresh ? s.add : 'Modifica: ' + (d.name || d.title || d.text || d.item || d.desc || s.title)} onClose={close}
    actions={<><button className="btn-quiet" onClick={() => t.move(col, d.id, -1)}>Sposta prima</button><button className="btn-quiet" onClick={() => t.move(col, d.id, 1)}>Sposta dopo</button>
      <Confirm label="Elimina" onYes={() => { t.del(col, d.id); onClose() }} /></>}>
    <div className="form">{s.f.map((f) => <Field key={f[0]} f={f} value={d[f[0]]} members={t.members} onSave={(k, v) => t.put(col, d.id, { [k]: v })} />)}
      {col === 'costs' && <div className="fld fld-w"><span>Scontrino</span><div className="receipts" onChange={() => { photo.current = true }}>
        {t.photos.filter((p) => p.col === 'costs' && p.item === d.id).map((p) => <figure key={p.id}><img src={photoUrl(p.path)} alt="Scontrino" /><Confirm label="Togli" onYes={() => t.delPhoto(p.id)} /></figure>)}
        <PhotoButton target={{ col, item: d.id, label: 'Scontrino: ' + (d.desc || 'spesa') }} label="Fotografa lo scontrino" />
      </div></div>}</div>
  </Sheet>
}
