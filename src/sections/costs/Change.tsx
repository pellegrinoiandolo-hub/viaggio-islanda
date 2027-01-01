import { useState } from 'react'
import { money, parseNum } from '../../core/util'

/* Il campo in cui si scrive resta com'è, l'altro si calcola. */
export function Change({ rate, currency }: { rate: number; currency: string }) {
  const [{ eur, v }, set] = useState({ eur: false, v: '' }), n = parseNum(v), other = isNaN(n) ? '' : money(eur ? n * rate : n / rate)
  const field = (label: string, mine: boolean, e: boolean) => <label className="field"><span>{label}</span><input inputMode="decimal" autoComplete="off" value={mine ? v : other} onChange={(x) => set({ eur: e, v: x.target.value })} /></label>
  return <section><h2>Cambio</h2><div className="change">{field(currency, !eur, false)}{field('Euro', eur, true)}</div><p className="mu">1 € = {money(rate)} {currency}, dai dati del viaggio</p></section>
}
