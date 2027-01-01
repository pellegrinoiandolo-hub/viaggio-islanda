import { Component, type ReactNode } from 'react'
import { Button } from '../ui/Button'

/* Un errore in una pagina non deve lasciare lo schermo bianco. */
export class Crash extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false }
  static getDerivedStateFromError() { return { bad: true } }
  render() {
    return !this.state.bad ? this.props.children : <main className="page"><h1>Qualcosa non ha funzionato</h1><p>I dati sono al sicuro. Ricarica la pagina; se succede ancora, torna all'inizio.</p>
      <div className="row"><Button kind="main" onClick={() => location.reload()}>Ricarica</Button><Button onClick={() => location.assign('/')}>Vai all'inizio</Button></div></main>
  }
}
