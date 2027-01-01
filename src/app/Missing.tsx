import { Link } from 'react-router-dom'

export const Missing = ({ what, to, back }: { what: string; to: string; back: string }) => <div className="body">
  <h1>Non trovo {what}</h1><p>Forse è cambiato l'indirizzo, oppure qualcuno del gruppo l'ha tolto.</p>
  <Link className="btn main" to={to}>{back}</Link></div>
