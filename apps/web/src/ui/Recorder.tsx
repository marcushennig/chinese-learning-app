import { useEffect, useRef, useState } from 'react'
import { stop as hush } from '../services/speech'
import { D, I } from './ui'

const MAX = 10000
/** Eigene Aussprache aufnehmen und anhören. Die Aufnahme bleibt im Arbeitsspeicher und wird nie verschickt. */
export function Recorder() {
  const [state, setState] = useState<'idle' | 'wait' | 'rec'>('idle'),
    [url, setUrl] = useState(''),
    [err, setErr] = useState(''),
    rec = useRef<MediaRecorder | null>(null),
    alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      if (rec.current?.state === 'recording') rec.current.stop()
    }
  }, [])
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url])
  if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices) return null
  const start = async () => {
    hush()
    setErr('')
    setState('wait')
    try {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true }),
        r = new MediaRecorder(mic),
        parts: Blob[] = [],
        off = () => mic.getTracks().forEach((t) => t.stop())
      if (!alive.current) return off()
      const limit = setTimeout(() => r.state === 'recording' && r.stop(), MAX)
      r.ondataavailable = (e) => parts.push(e.data)
      r.onstop = () => {
        clearTimeout(limit)
        off()
        if (!alive.current) return
        setUrl(URL.createObjectURL(new Blob(parts, { type: r.mimeType })))
        setState('idle')
      }
      rec.current = r
      r.start()
      setState('rec')
    } catch {
      if (!alive.current) return
      setState('idle')
      setErr('Kein Zugriff auf das Mikrofon. Erlaube es in den Einstellungen des Browsers.')
    }
  }
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="row">
        <button
          type="button"
          className={`sec grow row${state === 'rec' ? ' err' : ''}`}
          style={{ justifyContent: 'center' }}
          disabled={state === 'wait'}
          onClick={() => (state === 'rec' ? rec.current?.stop() : void start())}
        >
          <I d={state === 'rec' ? D.stop : D.mic} s={20} />
          {state === 'rec' ? 'Aufnahme beenden' : url ? 'Neu aufnehmen' : 'Mich aufnehmen'}
        </button>
        {url && state !== 'rec' && (
          <button
            type="button"
            className="sec grow"
            onClick={() => {
              hush()
              void new Audio(url).play().catch(() => setErr('Die Aufnahme lässt sich nicht abspielen.'))
            }}
          >
            Meine Aufnahme
          </button>
        )}
      </div>
      {err && (
        <p className="sm err" role="alert">
          {err}
        </p>
      )}
    </div>
  )
}
