import { Gallery } from '../../app/Gallery'
import { shared } from '../../core/photos'
import { useTrip } from '../../core/store'
import { PhotoButton } from '../../ui/PhotoButton'

export function Photos() {
  const list = shared(useTrip().photos)
  return <div className="body"><header className="head"><h1>Foto</h1><PhotoButton label="Carica foto" /></header>
    {!list.length && <p className="mu">Ancora nessuna foto. Quelle aggiunte da un luogo, da un giorno o da un'escursione compaiono anche qui.</p>}
    <Gallery photos={list} /></div>
}
