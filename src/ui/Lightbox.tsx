import { useEffect, useRef, useState } from 'react'
import { caption, removePhoto, useStore } from '../core/store'
import type { FieldDef, Photo } from '../core/types'
import { fdate } from '../core/util'
import { Button, Confirm } from './Button'
import { Field } from './Field'
import { Icon } from './Icon'
import { Img } from './Img'
import { Sheet, useLeave } from './Sheet'

const CAP: FieldDef = { k: 'cap', label: 'Didascalia', type: 'text' }
/* Una foto alla volta. Segue la foto e non il posto: se intanto ne arriva una nuova, quella aperta non cambia. */
export function Lightbox({ photos, index, onClose }: { photos: Photo[]; index: number; onClose(): void }) {
  const [id, setId] = useState(photos[index]?.id), last = useRef(index), at = photos.findIndex((p) => p.id === id), i = at < 0 ? Math.min(last.current, photos.length - 1) : at, p = photos[i]
  useEffect(() => { last.current = Math.max(0, i); if (p && p.id !== id) setId(p.id) }, [i, p, id])
  return <Sheet cls="view" title={p ? `${i + 1} di ${photos.length}` : 'Foto'} onClose={onClose}>{p ? <One p={p} prev={photos[i - 1]} next={photos[i + 1]} go={(x) => setId(x.id)} /> : <Gone />}</Sheet>
}
function Gone() { const leave = useLeave(); useEffect(leave, [leave]); return null }

function One({ p, prev, next, go }: { p: Photo; prev?: Photo; next?: Photo; go(p: Photo): void }) {
  const { offline } = useStore(), from = useRef(0), step = (x?: Photo) => x && go(x)
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.target as HTMLElement).matches?.('input, textarea')) return; if (e.key === 'ArrowLeft') step(prev); if (e.key === 'ArrowRight') step(next) }
    addEventListener('keydown', key); return () => removeEventListener('keydown', key)
  })
  return <>
    <div className="pic" onTouchStart={(e) => { from.current = e.touches.length === 1 ? e.touches[0]!.clientX : NaN }} onTouchEnd={(e) => { const d = e.changedTouches[0]!.clientX - from.current; if (d > 60) step(prev); if (d < -60) step(next) }}>
      <Img src={'foto:' + p.path} alt={p.cap || p.label || 'Foto del gruppo'} />
      <Button disabled={!prev} aria-label="Foto prima" onClick={() => step(prev)}><Icon name="chevron-left" /></Button><Button disabled={!next} aria-label="Foto dopo" onClick={() => step(next)}><Icon name="chevron-right" /></Button></div>
    {offline ? p.cap && <p>{p.cap}</p> : <Field key={p.id} f={CAP} value={p.cap} onSave={(v) => caption(p.id, String(v))} />}
    <div className="head"><p className="mu">{[p.label, p.by, fdate(p.day, { day: 'numeric', month: 'long' })].filter(Boolean).join(', ')}</p>
      {!offline && <Confirm key={p.id} label="Elimina" sure="Tocca di nuovo per eliminare" onYes={() => removePhoto(p.id)} />}</div>
  </>
}
