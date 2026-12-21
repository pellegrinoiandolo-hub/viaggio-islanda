import { Component, lazy, Suspense } from 'react'

/* After a deploy an open page may ask for a file that no longer exists: reload once to get the new version. */
export const lazyLoad = (load) => () => load().catch((e) => {
  if (!sessionStorage.getItem('isl-reloaded')) { sessionStorage.setItem('isl-reloaded', '1'); location.reload(); return new Promise(() => {}) }
  throw e
})
addEventListener('load', () => setTimeout(() => sessionStorage.removeItem('isl-reloaded'), 10000))

const TripMapReal = lazy(lazyLoad(() => import('./TripMap.jsx')))

class Guard extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? <p className="note">La mappa non si carica: ricarica la pagina quando c'è rete.</p> : this.props.children }
}

/* The map code (Leaflet) loads only when a map is on screen. */
export default function TripMap(props) {
  return <Guard><Suspense fallback={<div className="tmap"><div className="tmap-box" /></div>}><TripMapReal {...props} /></Suspense></Guard>
}
