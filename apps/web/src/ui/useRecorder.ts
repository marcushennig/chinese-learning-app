// Mikrofon aufnehmen, gemeinsam für „Mich aufnehmen“ und das Einsprechen von Comics
import { useEffect, useRef, useState } from 'react'
import { stop as hush } from '../services/speech'

/** max: längste Aufnahme in Millisekunden. done bekommt die fertige Aufnahme, solange die Ansicht offen ist. */
export function useRecorder(max: number, done: (b: Blob) => void) {
  const [state, setState] = useState<'idle' | 'wait' | 'rec'>('idle'),
    [err, setErr] = useState(''),
    rec = useRef<MediaRecorder | null>(null),
    alive = useRef(true),
    give = useRef(done)
  give.current = done
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      if (rec.current?.state === 'recording') rec.current.stop()
    }
  }, [])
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
      const limit = setTimeout(() => r.state === 'recording' && r.stop(), max)
      r.ondataavailable = (e) => parts.push(e.data)
      r.onstop = () => {
        clearTimeout(limit)
        off()
        if (!alive.current) return
        give.current(new Blob(parts, { type: r.mimeType }))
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
  return {
    can: typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices,
    state,
    err,
    setErr,
    start: () => void start(),
    stop: () => rec.current?.state === 'recording' && rec.current.stop(),
  }
}
