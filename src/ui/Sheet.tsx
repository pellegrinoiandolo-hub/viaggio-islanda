import { useEffect, useRef, type ReactNode } from 'react'
import { Button } from './Button'

/* Finestra: il focus entra, resta dentro e torna dov'era; Esc e un tocco fuori la chiudono. */
export function Sheet({ title, onClose, children }: { title: string; onClose(): void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), going = useRef(0), close = useRef(onClose)
  useEffect(() => { close.current = onClose })
  const leave = () => {
    if (going.current) return
    ;(document.activeElement as HTMLElement | null)?.blur() // salva il campo che si sta scrivendo
    ref.current!.parentElement!.classList.add('out')
    going.current = window.setTimeout(() => close.current(), 150) // come .out in base.css
  }
  useEffect(() => {
    const el = ref.current!, before = document.activeElement as HTMLElement | null
    document.body.classList.add('still'); el.focus({ preventScroll: true })
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') leave()
      if (e.key !== 'Tab') return
      const f = [...el.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input, select, textarea, summary')], a = document.activeElement
      const end = e.shiftKey ? f[0] : f.at(-1)
      if (f.length && (!el.contains(a) || a === end || (e.shiftKey && a === el))) { e.preventDefault(); (e.shiftKey ? f.at(-1) : f[0])!.focus() }
    }
    addEventListener('keydown', key)
    return () => { clearTimeout(going.current); going.current = 0; removeEventListener('keydown', key); document.body.classList.remove('still'); if (before?.isConnected) before.focus({ preventScroll: true }) }
  }, [])
  return (
    <div className="sheet-bg" onClick={(e) => { if (e.target === e.currentTarget) leave() }}>
      <div ref={ref} tabIndex={-1} className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <header><h2>{title}</h2><Button onClick={leave}>Fine</Button></header>
        <div>{children}</div>
      </div>
    </div>
  )
}
