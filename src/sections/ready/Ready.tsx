import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { install, useInstall } from '../../core/install'
import { download, inspect } from '../../core/ready'
import { useSections } from '../../app/useSections'
import { useStore, useTrip } from '../../core/store'
import type { Check } from '../../core/types'
import { Button } from '../../ui/Button'
import { Icon } from '../../ui/Icon'
import './ready.css'

/* Da guardare la sera prima, con il wi-fi: cosa si aprirà anche senza rete. */
export function Ready() {
  const t = useTrip(), { trip, pending, offline, say } = t, sections = useSections(), { box } = useStore(), [all, setAll] = useState<Check[]>(), [busy, setBusy] = useState(false), app = useInstall()
  const look = useCallback(() => inspect(t, box!, pending, sections).then(setAll, () => {}), [t, box, pending, sections])
  useEffect(() => { look(); const z = setInterval(look, 3000); return () => clearInterval(z) }, [look]) // le memorie cambiano senza avvisare
  const lost = all?.filter((c) => c.ok === false) ?? [], fix = lost.some((c) => c.name !== 'Mappa')
  const get = async () => { setBusy(true); try { await download(t, box!, sections) } finally { await look(); setBusy(false); if (!navigator.onLine) say('La rete è andata via: riprova più tardi') } }
  return <div className="body"><h1>Pronti</h1>
    <p role="status" className="lead">{!all ? 'Controllo…' : !lost.length ? 'Tutto pronto: il viaggio si apre anche senza rete.' : (lost.length === 1 ? 'Manca una cosa' : `Mancano ${lost.length} cose`) + ' per partire senza rete.'}</p>
    <ul className="checks">{all?.map((c) => <li key={c.name} data-ok={String(c.ok)}><Icon name={c.ok ? 'check' : c.ok === null ? 'clock' : 'x'} /><div><b>{c.name}</b><p>{c.text}</p>{c.day && <Link to={`/${trip.id}/viaggio?g=${c.day}&vista=mappa`}>Apri la mappa del giorno {c.day}</Link>}</div><span>{c.ok ? 'Pronto' : c.ok === null ? 'Non ancora' : 'Manca'}</span></li>)}</ul>
    {fix && <div className="row"><Button kind="main" disabled={offline || busy} onClick={get}>{busy ? 'Scarico…' : 'Scarica quello che manca'}</Button>{offline && <p className="mu">Serve la rete.</p>}</div>}
    <section><h2>Icona sul telefono</h2>
      {app === 'done' ? <p>Il sito è installato: si apre come le altre app.</p> : <>
        {app === 'ask' && <div className="row"><Button onClick={install}>Installa</Button></div>}
        <p><b>iPhone:</b> in Safari tocca Condividi, poi «Aggiungi alla schermata Home».</p>
        <p><b>Android:</b> in Chrome apri il menu con i tre puntini, poi «Aggiungi a schermata Home» o «Installa app».</p>
        <p className="mu">Su iPhone l'icona tiene una copia sua: aprila una volta con la rete, entra con il codice e torna qui a controllare.</p></>}</section>
  </div>
}
