import { useState, type CSSProperties } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { coverOf, DAY_COLORS } from '../core/plan'
import { useTrip } from '../core/store'
import type { Section } from '../core/types'
import { dayNum, fdate, goTo, lines, point, safeUrl, str, telOf } from '../core/util'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { Img } from '../ui/Img'
import { Gallery } from './Gallery'
import { PhotoButton } from '../ui/PhotoButton'
import { Form } from './Form'
import { Linkify } from './Linkify'
import { Missing } from './Missing'

/* Scheda standard di una voce, costruita dai campi della sua sezione. */
export function ItemPage({ s }: { s: Section }) {
  const { id = '' } = useParams(), t = useTrip(), [edit, setEdit] = useState(false), nav = useNavigate()
  const i = t.col(s.id).find((x) => x.id === id)
  if (!i) return <Missing what="questa voce" to={'../' + s.path} back={s.title} />
  const show = s.fields.filter((f) => !f.form && f.k !== 'seen' && f.k !== 'done' && f.k !== 'gem' && str(i[f.k]) && i[f.k] !== false)
  const facts = show.filter((f) => f.type !== 'area' && f.type !== 'url'), texts = show.filter((f) => f.type === 'area'), links = show.filter((f) => f.type === 'url' && safeUrl(i[f.k]))
  const done = s.fields.find((f) => f.k === 'done' || f.k === 'seen')
  const at = s.fields.some((f) => f.k === 'lat') ? point(i) : null, cover = coverOf(s.id, i, t.photos), n = dayNum(i.day), seen = !!(done && i[done.k])
  const likes = t.votes.filter((v) => v.col === s.id && v.item === id).map((v) => v.member), mine = likes.includes(t.me)
  const own = cover?.startsWith('foto:')
  const kind = s.rows ? 'quiet' : 'ghost'
  const acts = <div className="row">{at && <a className="btn photo" href={goTo(at)} target="_blank" rel="noopener noreferrer"><Icon name="navigation" size={20} />Portami lì</a>}
    {done && <Button kind={kind} aria-pressed={seen} onClick={() => t.put(s.id, id, { [done.k]: !seen })}><Icon name={seen ? 'circle-check' : 'check'} size={20} />{done.k === 'done' ? done.label : seen ? 'Visto' : 'Segna come visto'}</Button>}
    {s.votes && <Button kind={kind} aria-pressed={mine} disabled={!t.me} onClick={() => t.vote(s.id, id, t.me, !mine)}><Icon name={mine ? 'circle-check' : 'star'} size={20} />Mi piace{likes.length > 0 && ` (${likes.length})`}</Button>}</div>
  return <article className="item" style={{ '--t': n ? DAY_COLORS[(n - 1) % DAY_COLORS.length] : undefined } as CSSProperties}>
    {s.rows ? <div className="body top-of"><Link className="btn quiet" to={'../' + s.path}><Icon name="chevron-left" />{s.title}</Link><h1>{s.label(i) || 'Senza nome'}</h1>{acts}</div>
    : <div className="hero on-photo" data-photo={cover ? '' : undefined}><Img src={cover} />
      <Link className="back" to={'../' + s.path}><Icon name="chevron-left" />{s.title}</Link>
      <div>{!!i.gem && <span className="gem"><Icon name="gem" size={16} />Chicca</span>}<h1>{s.label(i) || 'Senza nome'}</h1>
        {acts}</div>
      {!own && cover && safeUrl(i.credit) && <a className="credit" href={safeUrl(i.credit)} target="_blank" rel="noopener noreferrer">Foto: Wikimedia Commons</a>}
    </div>}
    <div className="body cols">
      <div className="text">{texts.filter((f) => !f.fold).map((f) => { const l = lines(i[f.k]); return <section key={f.k}><h2>{f.label}</h2>
        {f.list && l.length > 1 ? <ul className="dots">{l.map((x, j) => <li key={j}><Linkify text={x} /></li>)}</ul> : l.map((x, j) => <p key={j}><Linkify text={x} /></p>)}</section> })}
        {texts.filter((f) => f.fold).map((f) => <details key={f.k}><summary>{f.label}</summary>{lines(i[f.k]).map((x, j) => <p key={j}><Linkify text={x} /></p>)}</details>)}
        {likes.length > 0 && <p className="mu">Piace a {likes.join(', ')}</p>}</div>
      <aside>{facts.length > 0 && <dl>{facts.map((f) => <div key={f.k}><dt>{f.label}</dt><dd>{f.type === 'tel' && telOf(i[f.k]) ? <a href={'tel:' + telOf(i[f.k])}>{str(i[f.k])}</a> : f.type === 'mail' && str(i[f.k]).includes('@') ? <a href={'mailto:' + str(i[f.k])}>{str(i[f.k])}</a> : f.type === 'date' ? fdate(i[f.k]) : f.type === 'num' ? Number(i[f.k]).toLocaleString('it-IT') : lines(i[f.k]).join(', ')}</dd></div>)}</dl>}
        {links.map((f) => <a key={f.k} href={safeUrl(i[f.k])} target="_blank" rel="noopener noreferrer">{f.label}</a>)}
        <Button onClick={() => setEdit(true)}><Icon name="pencil" size={18} />Modifica</Button></aside>
    </div>
    {s.More && <s.More i={i} />}
    {s.photos && <div className="body"><Gallery photos={t.photos.filter((p) => p.col === s.id && p.item === id)} /><PhotoButton label={s.photos} target={{ col: s.id, item: id, label: s.label(i) }} /></div>}
    {edit && <Form s={s} id={id} onClose={() => setEdit(false)} onGone={() => nav('../' + s.path, { replace: true })} />}
  </article>
}
