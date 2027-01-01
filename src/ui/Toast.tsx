import { say, useStore } from '../core/store'

export function Toast() {
  const { toast } = useStore()
  return <div role="status" aria-live="polite">{toast && <div className="toast">{toast.text}{toast.undo && <button onClick={() => { const f = toast.undo!; say('Ripristinato'); f() }}>Annulla</button>}</div>}</div>
}
