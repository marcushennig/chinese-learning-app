import { useState } from 'react'
import { log } from '../services/store'

/** Meldet einen Fehler im Inhalt. Die Liste steht in den Einstellungen und lässt sich als Datei sichern. */
export function Report({ z }: { z: string }) {
  const [on, setOn] = useState(false),
    [v, setV] = useState(''),
    [ok, setOk] = useState(false)
  if (ok) return <p className="sm mu">Gemeldet. Du findest es in den Einstellungen.</p>
  if (!on)
    return (
      <button type="button" className="sm mu report" onClick={() => setOn(true)}>
        Fehler melden
      </button>
    )
  return (
    <form
      className="stack"
      style={{ width: '100%' }}
      onSubmit={(e) => {
        e.preventDefault()
        void log([{ k: 'flag', z: z.slice(0, 200), note: v.trim().slice(0, 500) }])
        setOk(true)
      }}
    >
      <input
        className="field"
        autoFocus
        aria-label="Was stimmt nicht?"
        placeholder="Was stimmt nicht?"
        maxLength={500}
        value={v}
        onChange={(e) => setV(e.target.value)}
      />
      <div className="row">
        <button type="button" className="sec grow" onClick={() => setOn(false)}>
          Abbrechen
        </button>
        <button className="sec grow">Melden</button>
      </div>
    </form>
  )
}
