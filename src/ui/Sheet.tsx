import { createContext, useContext, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { Button } from './Button'

const Leave = createContext(() => {})
/* Chiude la finestra in cui ci si trova, come il tasto Fine. */
export const useLeave = () => useContext(Leave)

/* Finestra: il focus entra, resta dentro e torna dov'era. Fine, Esc, un tocco fuori e il tasto Indietro del telefono la chiudono allo stesso modo:
   aprirla aggiunge un passo alla cronologia e chiuderla lo toglie. Un link al suo interno deve usare `replace`, così prende il posto di quel passo. */
export function Sheet({ title, cls = '', onClose, children }: { title: string; cls?: string; onClose(): void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), going = useRef(0), close = useRef(onClose)
  useEffect(() => { close.current = onClose })
  const leave = useRef(() => { if (!going.current) history.back() }).current
  useLayoutEffect(() => { // prima che si veda: un Indietro immediato deve trovare già il passo
    const el = ref.current!, before = document.activeElement as HTMLElement | null
    if (!history.state?.sheet) history.pushState({ ...history.state, sheet: true }, '')
    document.body.classList.add('still'); el.focus({ preventScroll: true })
    const gone = () => {
      if (going.current) return
      ;(document.activeElement as HTMLElement | null)?.blur() // salva il campo che si sta scrivendo
      el.parentElement!.classList.add('out')
      going.current = window.setTimeout(() => close.current(), 150) // come .out in base.css
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') leave()
      if (e.key !== 'Tab') return
      const f = [...el.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input, select, textarea, summary')], a = document.activeElement
      const end = e.shiftKey ? f[0] : f.at(-1)
      if (f.length && (!el.contains(a) || a === end || (e.shiftKey && a === el))) { e.preventDefault(); (e.shiftKey ? f.at(-1) : f[0])!.focus() }
    }
    addEventListener('keydown', key); addEventListener('popstate', gone)
    return () => { clearTimeout(going.current); going.current = 0; removeEventListener('keydown', key); removeEventListener('popstate', gone); document.body.classList.remove('still'); if (before?.isConnected) before.focus({ preventScroll: true }) }
  }, [leave])
  return (
    <div className="sheet-bg" onClick={(e) => { if (e.target === e.currentTarget) leave() }}>
      <div ref={ref} tabIndex={-1} className={'sheet ' + cls} role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-top"><h2>{title}</h2><Button onClick={leave}>Fine</Button></div>
        <div className="sheet-body"><Leave value={leave}>{children}</Leave></div>
      </div>
    </div>
  )
}
