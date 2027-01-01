import { useEffect, useState } from 'react'
import type { FieldDef } from '../core/types'
import { str } from '../core/util'

/* Un campo del modulo. Salva quando si esce dal campo; spunte e scelte subito. */
export function Field({ f, value, onSave }: { f: FieldDef; value: unknown; onSave(v: unknown): void }) {
  const [v, setV] = useState(value == null ? '' : String(value))
  useEffect(() => setV(value == null ? '' : String(value)), [value])
  const commit = (x: string) => { if (x.trim() !== str(value)) onSave(f.type === 'num' ? (x.trim() === '' || !isFinite(+x) ? null : +x) : x.trim()) }
  if (f.type === 'check') return <label className="field check wide"><input type="checkbox" checked={!!value} onChange={(e) => onSave(e.target.checked)} /><span>{f.label}</span></label>
  return (
    <label className={'field' + (f.type === 'area' ? ' wide' : '')}><span>{f.label}</span>
      {f.type === 'area' ? <textarea value={v} onChange={(e) => setV(e.target.value)} onBlur={() => commit(v)} />
        : f.type === 'select' ? <select value={v} onChange={(e) => { setV(e.target.value); commit(e.target.value) }}>{[...new Set(['', v, ...(f.options || [])])].map((o) => <option key={o} value={o}>{o || '—'}</option>)}</select>
        : <input type={f.type === 'num' ? 'number' : f.type} step={f.type === 'num' ? 'any' : undefined} inputMode={f.type === 'num' ? 'decimal' : undefined} value={v}
            onChange={(e) => setV(e.target.value)} onBlur={() => commit(v)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />}
    </label>
  )
}
