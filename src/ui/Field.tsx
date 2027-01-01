import { useEffect, useRef, useState } from 'react'
import { say } from '../core/store'
import type { FieldDef } from '../core/types'
import { lines, parseNum, str } from '../core/util'

const show = (f: FieldDef, v: unknown) => (f.type === 'num' ? str(v).replace('.', ',') : v == null ? '' : String(v))
/* Un campo del modulo. Salva quando si esce dal campo o si chiude il modulo; spunte e scelte subito. */
export function Field({ f, value, onSave }: { f: FieldDef; value: unknown; onSave(v: unknown): void }) {
  const [v, setV] = useState(() => show(f, value)), [bad, setBad] = useState(false), dirty = useRef(false)
  useEffect(() => { if (!dirty.current) setV(show(f, value)) }, [f, value]) // ciò che si sta scrivendo vince su una modifica arrivata intanto
  const commit = (x: string) => {
    dirty.current = false
    const t = x.trim()
    if (f.type !== 'num') { if (t !== str(value)) onSave(t); return }
    const n = parseNum(t, f.max != null), no = t !== '' && (isNaN(n) || n < (f.min ?? -Infinity) || n > (f.max ?? Infinity)) // solo le coordinate hanno un massimo
    setBad(no); if (no) say(`${f.label} non salvato: «${t}»`) // il modulo può essere già chiuso
    if (!no && (t === '' ? str(value) !== '' : str(n) !== str(value))) onSave(t === '' ? null : n)
  }
  const last = useRef(() => {})
  useEffect(() => { last.current = () => { if (dirty.current) commit(v) } })
  useEffect(() => () => last.current(), [])
  if (f.type === 'check') return <label className="field check wide"><input type="checkbox" checked={!!value} onChange={(e) => onSave(e.target.checked)} /><span>{f.label}</span></label>
  if (f.type === 'memset') {
    const on = lines(value)
    return <fieldset className="field wide"><legend>{f.label}</legend><div className="row">{[...new Set([...(f.options || []), ...on])].map((m) => <label key={m} className="field check"><input type="checkbox" checked={on.includes(m)} onChange={(e) => onSave((e.target.checked ? [...on, m] : on.filter((x) => x !== m)).join('\n'))} /><span>{m}</span></label>)}</div></fieldset>
  }
  const p = { value: v, onChange: (e: { target: { value: string } }) => { dirty.current = true; setV(e.target.value) }, onBlur: () => commit(v) }
  return (
    <label className={'field' + (f.type === 'area' ? ' wide' : '')}><span>{f.label}</span>
      {f.type === 'area' ? <textarea {...p} />
        : /^(select|member|memall|cur)$/.test(f.type) ? <select value={v} onChange={(e) => { setV(e.target.value); commit(e.target.value) }}>{[...new Set(['', v, ...(f.options || [])])].map((o) => <option key={o} value={o}>{o || '—'}</option>)}</select>
        // un campo "number" legge la virgola in modo diverso da telefono a telefono; la tastiera "decimal" dell'iPhone non ha il segno meno
        : <input {...p} type={f.type === 'num' ? 'text' : f.type === 'mail' ? 'email' : f.type} inputMode={f.type === 'num' && !((f.min ?? 0) < 0) ? 'decimal' : undefined} aria-invalid={bad || undefined} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />}
      {bad && <small role="alert">Non salvato. Scrivi un numero{f.max != null && ` tra ${f.min ?? 0} e ${f.max}`}, per esempio 63,61.</small>}
    </label>
  )
}
