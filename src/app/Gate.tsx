import { useState } from 'react'
import { unlock } from '../core/store'
import { Button } from '../ui/Button'
import { Img } from '../ui/Img'

const SAY = { wrong: 'Codice non riconosciuto. Controlla di averlo scritto come te l\'hanno mandato.', offline: 'Non riesco a collegarmi. Controlla la rete e riprova.' }
export function Gate() {
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  return <main className="gate on-photo"><Img src="img/p08.jpg" />
    <form onSubmit={async (e) => {
      e.preventDefault()
      const d = new FormData(e.currentTarget)
      setBusy(true); setErr('')
      const r = await unlock(String(d.get('code')), String(d.get('name')))
      if (r !== 'ok') { setErr(SAY[r]); setBusy(false) }
    }}>
      <h1>I nostri viaggi</h1>
      <label className="field"><span>Codice del gruppo</span><input name="code" required autoComplete="current-password" autoCapitalize="none" spellCheck={false} /></label>
      <label className="field"><span>Il tuo nome</span><input name="name" autoComplete="given-name" /></label>
      {err && <p role="alert">{err}</p>}
      <Button kind="photo" type="submit" disabled={busy}>{busy ? 'Un momento…' : 'Entra'}</Button>
    </form></main>
}
