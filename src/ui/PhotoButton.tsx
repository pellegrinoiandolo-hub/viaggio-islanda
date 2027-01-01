import { useState } from 'react'
import { say, upload, useStore, type Target } from '../core/store'
import { Icon } from './Icon'

/* Carica foto legate a una voce. Serve la rete: un file grande in attesa riempirebbe il telefono. */
export function PhotoButton({ target = {}, label, onDone }: { target?: Target; label: string; onDone?(n: number): void }) {
  const { offline } = useStore(), [busy, setBusy] = useState(''), [bad, setBad] = useState<string[]>([]), [maybe, setMaybe] = useState<string[]>([])
  async function go(files: File[]) {
    if (!files.length) return
    setBad([]); setMaybe([])
    const r = await upload(files, target, (n) => setBusy(files.length > 1 ? `Carico ${n} di ${files.length}…` : 'Carico…'))
    setBusy(''); setBad(r.failed); setMaybe(r.unsure); if (r.unsure.length) say(ask(r.unsure))
    if (r.failed.length) say(`${r.failed.length === 1 ? 'Non caricata' : 'Non caricate'}: ${r.failed.join(', ')}`) // la finestra può essere già chiusa
    onDone?.(r.ok)
  }
  const ask = (names: string[]) => `Il telefono non ha avuto risposta per ${names.join(', ')}. Controlla se compare prima di riprovare.`
  return <div className="up">
    <label className="btn quiet" data-off={offline || busy ? '' : undefined}><input className="sr" type="file" accept="image/*" multiple disabled={offline || !!busy} onChange={(e) => { const fs = [...(e.target.files || [])]; e.target.value = ''; go(fs) }} /><Icon name="image" size={20} />{busy || label}</label>
    {offline && <p className="mu">Per caricare le foto serve la rete.</p>}
    {maybe.length > 0 && <p role="alert">{ask(maybe)}</p>}
    {bad.length > 0 && <p role="alert">{bad.length === 1 ? 'Non caricata' : 'Non caricate'}: {bad.join(', ')}. Riprova, oppure salvala come JPEG.</p>}
  </div>
}
