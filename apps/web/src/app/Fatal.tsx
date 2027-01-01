import { Component, useState, type ReactNode } from 'react'
import { exportRaw } from '../services/store'

/** Letzter Ausweg: Der Lernstand bleibt sicherbar, auch wenn die App nicht läuft. */
export function Fatal({ msg }: { msg: string }) {
  const [note, setNote] = useState('')
  return (
    <div className="app">
      <main className="col">
        <h1>Das hat nicht geklappt</h1>
        <p>Die App kann gerade nicht weitermachen. Dein Lernstand auf diesem Gerät ist noch da.</p>
        <button className="main" onClick={() => location.assign(import.meta.env.BASE_URL)}>
          Neu laden
        </button>
        <button
          className="sec"
          onClick={() =>
            void exportRaw().then(
              () => setNote('Datei gesichert.'),
              (e) => setNote(e instanceof Error ? e.message : 'Sichern fehlgeschlagen.'),
            )
          }
        >
          Lernstand als Datei sichern
        </button>
        {note && (
          <p className="sm" role="status">
            {note}
          </p>
        )}
        <p className="sm mu">{msg}</p>
      </main>
    </div>
  )
}
export class Boundary extends Component<{ children: ReactNode }, { msg: string }> {
  state = { msg: '' }
  static getDerivedStateFromError(e: unknown) {
    return { msg: e instanceof Error ? e.message : 'Unbekannter Fehler' }
  }
  componentDidCatch(e: unknown) {
    console.error('Anzeige fehlgeschlagen:', e)
  }
  render() {
    return this.state.msg ? <Fatal msg={this.state.msg} /> : this.props.children
  }
}
