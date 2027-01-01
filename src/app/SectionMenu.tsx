import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { HAS, fromItem } from '../core/made'
import { PACKS } from '../core/packs'
import { specials } from '../core/sections'
import { copyTo, useStore, useTrip } from '../core/store'
import type { FieldDef, Item } from '../core/types'
import { lines, str } from '../core/util'
import { Button } from '../ui/Button'
import { Field } from '../ui/Field'
import { Icon } from '../ui/Icon'
import type { IconName } from '../ui/icons'
import { SPACES } from './spaces'

const PICK: [IconName, string][] = [['star', 'Stella'], ['waves', 'Onde'], ['mountain', 'Montagna'], ['tree-pine', 'Albero'], ['landmark', 'Monumento'], ['utensils', 'Posate'], ['coffee', 'Caffè'], ['fish', 'Pesce'], ['camera', 'Macchina foto'], ['ticket', 'Biglietto'], ['music', 'Musica'], ['shopping-bag', 'Borsa'], ['ship', 'Nave'], ['train-front', 'Treno'], ['car', 'Auto'], ['bed-double', 'Letto'], ['flag', 'Bandiera'], ['heart', 'Cuore'], ['map-pin', 'Segnaposto'], ['sparkles', 'Scintille']]
const NAME: FieldDef[] = [{ k: 'title', label: 'Nome della sezione', type: 'text' }, { k: 'one', label: 'Una voce si chiama (per esempio «ristorante»)', type: 'text' }]

/* Le sezioni del viaggio aperto: quelle speciali da accendere e quelle create dal gruppo. */
export function SectionMenu({ onClose }: { onClose(): void }) {
  const { trip, col, put, say } = useTrip(), [open, setOpen] = useState(''), all = col('sections').filter((i) => str(i.title)), live = all.filter((i) => !i.archived), old = all.filter((i) => i.archived)
  const extra = trip.extra ?? [], set = (patch: Record<string, unknown>) => put('trip', 'info', patch)
  const archive = (i: Item, archived: boolean) => { put('sections', i.id, { archived }); setOpen(''); say(archived ? `«${str(i.title)}» archiviata` : `«${str(i.title)}» ripresa`, () => put('sections', i.id, { archived: !archived })) }
  return <div className="form">
    <label className="field"><span>Destinazione</span><select value={trip.pack ?? ''} onChange={(e) => set({ pack: e.target.value, extra: null })}><option value="">Un'altra</option>{Object.entries(PACKS).map(([id, p]) => <option key={id} value={id}>{p.title}</option>)}</select></label>
    <fieldset className="field"><legend>Sezioni speciali</legend>{specials(trip.pack).map((s) => <label key={s.id} className="field check"><input type="checkbox" checked={extra.includes(s.id)} onChange={(e) => set({ extra: (e.target.checked ? [...extra, s.id] : extra.filter((x) => x !== s.id)).join('\n') })} /><span>{s.title}</span></label>)}</fieldset>
    <div className="wide made">
      {live.length > 0 && <h3>Create dal gruppo</h3>}
      {live.map((i) => <div key={i.id}><div className="row"><Icon name={fromItem(i).icon!} /><b>{str(i.title)}</b><Button aria-label={'Modifica ' + str(i.title)} aria-expanded={open === i.id} onClick={() => setOpen(open === i.id ? '' : i.id)}><Icon name="pencil" size={18} />Modifica</Button></div>
        {open === i.id && <Edit i={i} live={live} onDone={() => setOpen('')} onArchive={() => archive(i, true)} />}</div>)}
      {open === 'new' ? <Edit live={live} onDone={onClose} /> : <Button onClick={() => setOpen('new')}><Icon name="plus" />Crea una sezione</Button>}
      {old.length > 0 && <><h3>Archiviate</h3>{old.map((i) => <div key={i.id} className="row"><Icon name={fromItem(i).icon!} /><b>{str(i.title)}</b><Button aria-label={'Riprendi ' + str(i.title)} onClick={() => archive(i, false)}>Riprendi</Button></div>)}</>}
    </div>
  </div>
}

/* Niente è salvato finché non si tocca Crea o Salva. */
function Edit({ i, live, onDone, onArchive }: { i?: Item; live: Item[]; onDone(): void; onArchive?(): void }) {
  const t = useTrip(), go = useNavigate(), s = i && fromItem(i), { trips } = useStore(), others = trips.filter((x) => x.id !== t.trip.id && !x.archived)
  const [was] = useState({ title: str(i?.title), one: str(i?.one), icon: (s?.icon ?? 'star') as string, space: (s?.space ?? 'guida') as string, has: lines(i?.has) }), [v, setV] = useState(was), [bad, setBad] = useState(false), [to, setTo] = useState(''), [too, setToo] = useState(false)
  const put = (k: string, x: unknown) => setV((now) => ({ ...now, [k]: x })), n = i ? t.col('x-' + i.id).length : 0
  async function save() {
    setBad(!v.title); if (!v.title) return
    const now = lines(i?.has), has = Object.keys(HAS).filter((k) => (v.has.includes(k) === was.has.includes(k) ? now : v.has).includes(k)).join('\n'), data = { ...v, has }
    if (i) { // solo ciò che è cambiato qui: il resto può averlo cambiato un altro intanto
      const diff = Object.fromEntries(Object.entries(data).filter(([k, x]) => (k === 'has' ? has !== now.join('\n') : x !== was[k as keyof typeof was])))
      if (Object.keys(diff).length) t.put('sections', i.id, diff)
      return onDone()
    }
    const id = await t.add('sections', data)
    if (id) { go(`/${t.trip.id}/x-${id}`, { replace: true }); onDone() }
  }
  const copy = async () => { if (await copyTo(to, { cols: [], made: [{ id: i!.id, items: too }] })) t.say(`«${v.title}» copiata in ${others.find((x) => x.id === to)?.name}`) }
  return <div className="form" role="group" aria-label={i ? str(i.title) : 'Sezione nuova'}>
    {NAME.map((f) => <Field key={f.k} f={f} value={v[f.k as 'title' | 'one']} onSave={(x) => put(f.k, str(x))} />)}
    <label className="field"><span>Dove sta nel menu</span><select value={v.space} onChange={(e) => put('space', e.target.value)}>{SPACES.filter((x) => x.id !== 'oggi').map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
    <fieldset className="field wide"><legend>Icona</legend><div className="look">{PICK.map(([k, name]) => <label key={k}><input type="radio" name={'icona' + (i?.id ?? '')} aria-label={name} checked={v.icon === k} onChange={() => put('icon', k)} /><Icon name={k} /></label>)}</div></fieldset>
    <fieldset className="field wide"><legend>Ogni voce ha un nome e in più</legend><div className="row">{Object.entries(HAS).map(([k, name]) => <label key={k} className="field check"><input type="checkbox" checked={v.has.includes(k)} onChange={(e) => put('has', e.target.checked ? [...v.has, k] : v.has.filter((x) => x !== k))} /><span>{name}</span></label>)}</div>
      <p className="mu">Togliere qualcosa lo nasconde: ciò che era scritto resta. I prezzi non entrano nelle Spese.</p></fieldset>
    {bad && <p className="wide" role="alert">Scrivi il nome della sezione.</p>}
    <div className="wide row"><Button kind="main" onClick={save}>{i ? 'Salva' : 'Crea'}</Button>
      {i && <><Button disabled={live[0] === i} onClick={() => t.move('sections', live, i.id, -1)}>Sposta prima</Button><Button disabled={live.at(-1) === i} onClick={() => t.move('sections', live, i.id, 1)}>Sposta dopo</Button><Button onClick={onArchive}><Icon name="archive" size={18} />Archivia</Button></>}</div>
    {i && others.length > 0 && <><label className="field"><span>Copia in un altro viaggio</span><select value={to} onChange={(e) => setTo(e.target.value)}><option value="">Scegli il viaggio</option>{others.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      {to && <div className="wide row">{n > 0 && <label className="field check"><input type="checkbox" checked={too} onChange={(e) => setToo(e.target.checked)} /><span>Anche le voci ({n})</span></label>}<Button onClick={copy}>Copia</Button></div>}</>}
  </div>
}
