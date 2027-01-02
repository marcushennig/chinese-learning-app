import { useEffect, useState } from 'react'
import { stop as hush } from '../services/speech'
import { D, I } from './ui'
import { useRecorder } from './useRecorder'

const MAX = 10000
/** Eigene Aussprache aufnehmen und anhören. Die Aufnahme bleibt im Arbeitsspeicher und wird nie verschickt. */
export function Recorder() {
  const [url, setUrl] = useState(''),
    r = useRecorder(MAX, (b) => setUrl(URL.createObjectURL(b)))
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url])
  if (!r.can) return null
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="row">
        <button
          type="button"
          className={`sec grow row${r.state === 'rec' ? ' err' : ''}`}
          style={{ justifyContent: 'center' }}
          disabled={r.state === 'wait'}
          onClick={() => (r.state === 'rec' ? r.stop() : r.start())}
        >
          <I d={r.state === 'rec' ? D.stop : D.mic} s={20} />
          {r.state === 'rec' ? 'Aufnahme beenden' : url ? 'Neu aufnehmen' : 'Mich aufnehmen'}
        </button>
        {url && r.state !== 'rec' && (
          <button
            type="button"
            className="sec grow"
            onClick={() => {
              hush()
              void new Audio(url).play().catch(() => r.setErr('Die Aufnahme lässt sich nicht abspielen.'))
            }}
          >
            Meine Aufnahme
          </button>
        )}
      </div>
      {r.err && (
        <p className="sm err" role="alert">
          {r.err}
        </p>
      )}
    </div>
  )
}
