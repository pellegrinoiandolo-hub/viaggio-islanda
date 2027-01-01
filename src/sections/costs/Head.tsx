import { useState } from 'react'
import { Link } from 'react-router-dom'
import { inEur, moveText, price, settle } from '../../core/costs'
import { useTrip } from '../../core/store'
import { eur, str } from '../../core/util'
import { Button } from '../../ui/Button'
import { Change } from './Change'
import './costs.css'

export function Head() {
  const { col, trip, me, say } = useTrip(), all = col('costs'), { tot, paid, owed, bal, moves, odd } = settle(all, trip), [busy, setBusy] = useState(false)
  const mine = me in owed, share = mine ? owed[me]! : tot / (trip.members.length || 1), cats = new Map<string, number>()
  for (const c of all) cats.set(str(c.cat) || 'Altro', (cats.get(str(c.cat) || 'Altro') || 0) + (inEur(c, trip) ?? 0))
  const byCat = [...cats].filter((x) => x[1]).sort((a, b) => b[1] - a[1])
  const save = async () => { setBusy(true); try { await (await import('../../core/excel')).exportXlsx(all, trip) } catch { say('File non creato. Riprova.') } setBusy(false) }
  const change = trip.rate && trip.currency && <Change rate={trip.rate} currency={trip.currency} />
  if (!all.length) return <div className="costs">{change}</div>
  return <div className="costs">
    <div className="figures"><p><b>{eur(tot)}</b>speso in tutto</p><p><b>{eur(share)}</b>{mine ? 'la tua parte' : 'in media a testa'}{trip.budget ? ` su ${eur(trip.budget)}` : ''}</p></div>
    {odd.length > 0 && <section className="warn" aria-label="Da sistemare"><h2>Da sistemare</h2><p>{odd.length === 1 ? 'Questa spesa non entra nei saldi' : 'Queste spese non entrano nei saldi'}: manca l'importo o chi ha pagato, oppure c'è un nome o una valuta che il viaggio non ha.</p>
      <ul className="dots">{odd.map((c) => <li key={c.id}><Link to={c.id}>{str(c.desc) || 'Senza nome'}, {price(c)}</Link></li>)}</ul></section>}
    <div className="two">
      <section><h2>Chi deve dare a chi</h2>{moves.length ? <ul className="moves" aria-label="Da dare">{moves.map((m) => <li key={m[0] + m[1]}>{moveText(m)}</li>)}</ul> : <p>{odd.length ? 'Niente da dare tra le spese contate.' : 'Siete in pari.'}</p>}
        <details><summary>Saldi</summary><dl>{bal.map(([m, v]) => <div key={m}><dt>{m}: ha pagato {eur(paid[m]!)}, la sua parte è {eur(owed[m]!)}</dt><dd>{v > 0.005 ? '+' : ''}{eur(v)}</dd></div>)}</dl></details></section>
      {byCat.length > 0 && <section aria-label="Per categoria"><h2>Per categoria</h2><ul className="bars">{byCat.map(([k, v]) => <li key={k}><span>{k}</span><b>{eur(v)}</b><i style={{ width: Math.max(1, v / byCat[0]![1] * 100) + '%' }} /></li>)}</ul></section>}
    </div>
    {change}
    <Button disabled={busy} onClick={save}>{busy ? 'Preparo il file…' : 'Esporta in Excel'}</Button>
  </div>
}
