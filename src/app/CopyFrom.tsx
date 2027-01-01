import { COPY, madeIn, type Pick } from '../core/copy'
import type { Box } from '../core/types'

/* Le caselle di cosa copiare da un viaggio: solo ciò che c'è. */
export function CopyFrom({ box, pick, onPick }: { box: Box; pick: Pick; onPick(p: Pick): void }) {
  const has = COPY.map(([col, name]) => ({ col, name, n: box.items.filter((r) => r.col === col).length })).filter((x) => x.n), made = madeIn(box)
  const tick = (label: string, on: boolean, set: (on: boolean) => void) => <label key={label} className="field check"><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} /><span>{label}</span></label>
  if (!has.length && !made.length) return <p className="mu">In questo viaggio non c'è niente da copiare.</p>
  return <div>{has.map(({ col, name, n }) => tick(`${name} (${n})`, pick.cols.includes(col), (on) => onPick({ ...pick, cols: on ? [...pick.cols, col] : pick.cols.filter((c) => c !== col) })))}
    {made.map(({ id, title, n }) => { const got = pick.made.find((m) => m.id === id), set = (m: Pick['made']) => onPick({ ...pick, made: [...pick.made.filter((x) => x.id !== id), ...m] })
      return <div key={id}>{tick('Sezione ' + title, !!got, (on) => set(on ? [{ id, items: false }] : []))}{got && n > 0 && tick(`Anche le voci di ${title} (${n})`, got.items, (items) => set([{ id, items }]))}</div> })}</div>
}
