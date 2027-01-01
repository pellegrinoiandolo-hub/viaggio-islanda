import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { coverOf, DAY_COLORS } from '../core/plan'
import { useTrip } from '../core/store'
import type { Item, Section } from '../core/types'
import { dayNum, fdate, str, upper } from '../core/util'
import { AddButton } from './AddButton'
import { Rows } from './Rows'
import { Tile } from './Tile'

/* L'elenco diviso in gruppi con un titolo. Un valore che non è tra le scelte del campo finisce in "Altro". */
function split(s: Section, all: Item[]): [string, Item[]][] {
  const k = s.group ?? (s.fields.some((f) => f.k === 'day') ? 'day' : ''), f = s.fields.find((x) => x.k === k), opts = f?.options
  if (!k) return [['', all]]
  const name = (i: Item) => (k === 'day' ? (dayNum(i.day) ? 'Giorno ' + dayNum(i.day) : 'Senza un giorno') : f?.type === 'date' ? upper(fdate(i[k])) || 'Senza data' : opts && !opts.includes(str(i[k])) ? 'Altro' : str(i[k]) || 'Altro')
  const groups = new Map<string, Item[]>()
  for (const i of all) groups.set(name(i), [...(groups.get(name(i)) || []), i])
  const rank = ([n, [i]]: [string, Item[]]) => (k === 'day' ? dayNum(i!.day) || 999 : n === 'Altro' ? 999 : opts ? opts.indexOf(n) : 0)
  return [...groups].sort((a, b) => rank(a) - rank(b) || (f?.type === 'date' ? str(b[1][0]![k]).localeCompare(str(a[1][0]![k])) : 0))
}

/* Elenco standard di una sezione. Filtro e ordine stanno nell'indirizzo, così Indietro li ritrova. */
export function List({ s }: { s: Section }) {
  const { col, photos, votes, trip } = useTrip(), [q, setQ] = useSearchParams(), who = (s.who && q.get('chi')) || '', top = !!s.votes && q.get('ordine') === 'voti'
  const set = (k: string, v: string) => setQ((p) => { v ? p.set(k, v) : p.delete(k); return p }, { replace: true })
  const likes = (i: Item) => votes.filter((v) => v.col === s.id && v.item === i.id).length, any = col(s.id).length > 0
  const all = col(s.id).filter((i) => !who || i[s.who!] === who || i[s.who!] === 'Tutti')
  const best = useMemo(() => new Map([...col(s.id)].sort((a, b) => likes(b) - likes(a)).map((i, n) => [i.id, n])), [top, col(s.id).length]) // eslint-disable-line react-hooks/exhaustive-deps -- votando, la riga non deve scappare da sotto il dito
  const groups: [string, Item[]][] = top ? [['', [...all].sort((a, b) => best.get(a.id)! - best.get(b.id)!)]] : split(s, all)
  return <div className="body">
    <header className="head"><h1>{s.title}</h1><AddButton s={s} /></header>
    {s.Head && <s.Head />}
    {any && (s.who || s.votes) && <div className="row tools">
      {s.who && <label className="field"><span>{s.fields.find((f) => f.k === s.who)!.label}</span><select value={who} onChange={(e) => set('chi', e.target.value)}><option value="">Tutte le persone</option>{trip.members.map((m) => <option key={m}>{m}</option>)}</select></label>}
      {s.votes && <div className="seg"><button type="button" aria-pressed={!top} onClick={() => set('ordine', '')}>In ordine</button><button type="button" aria-pressed={top} onClick={() => set('ordine', 'voti')}>Più votati</button></div>}</div>}
    {!any && <p className="mu">Ancora niente qui. Si comincia da «Aggiungi {s.one || 'voce'}».</p>}
    {any && !all.length && <p className="mu">Niente per {who}.</p>}
    {groups.map(([name, list]) => <section key={name} aria-label={name || undefined}>
      {name && <h2>{name}</h2>}
      {s.rows ? <Rows s={s} list={list} /> : <ul className="grid">{list.map((i) => { const n = dayNum(i.day), v = likes(i)
        return <li key={i.id}><Tile to={i.id} name={s.label(i) || 'Senza nome'} sub={[s.sub?.(i), v && (v === 1 ? '1 voto' : v + ' voti')].filter(Boolean).join(' · ')} cover={coverOf(s.id, i, photos)} gem={!!i.gem} seen={!!i.seen} icon={s.icon} color={n ? DAY_COLORS[(n - 1) % DAY_COLORS.length] : undefined} /></li> })}</ul>}
    </section>)}
  </div>
}
