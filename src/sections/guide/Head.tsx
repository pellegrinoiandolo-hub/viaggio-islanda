import { PACKS } from '../../core/packs'
import { useTrip } from '../../core/store'
import { Icon } from '../../ui/Icon'

/* Sempre in cima alla Guida: l'emergenza e i siti utili del luogo. */
export function Head() {
  const { trip } = useTrip()
  return <ul className="links"><li><a href={'tel:' + trip.sos}><Icon name="phone" size={20} /><b>Emergenza {trip.sos}</b><span>Ambulanza, polizia e soccorsi</span></a></li>
    {PACKS[trip.pack ?? '']?.links.map(([url, name, what]) => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer"><Icon name="external-link" size={20} /><b>{name}</b><span>{what}</span></a></li>)}</ul>
}
