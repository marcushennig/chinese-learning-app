// Strichfolge ansehen und selbst nachzeichnen
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { fits, glyph, length, type Glyph, type P } from '../logic/strokes'

const line = (l: P[]) => 'M' + l.map((p) => p.join(' ')).join('L')
export function Write({ z }: { z: string }) {
  const [g, setG] = useState<Glyph | null>(null),
    [err, setErr] = useState(''),
    [mode, setMode] = useState<'show' | 'play' | 'draw'>('show'),
    [n, setN] = useState(0), // fertige Striche
    [miss, setMiss] = useState(0),
    [ink, setInk] = useState<P[]>([]),
    down = useRef(false),
    drawn = useRef<P[]>([]), // vollständig, auch wenn das Zeichnen auf dem Bildschirm nachhinkt
    box = useRef<SVGSVGElement>(null)
  useEffect(() => {
    let on = true
    glyph(z).then(
      (x) => on && setG(x),
      () => on && setErr('Die Strichfolge ist gerade nicht erreichbar.'),
    )
    return () => {
      on = false
    }
  }, [z])
  // Beim Vormachen folgt ein Strich dem anderen, lange dauern länger.
  const time = g && mode === 'play' && n < g.m.length ? 250 + length(g.m[n]) * 0.6 : 0
  useEffect(() => {
    if (!time) return
    const t = setTimeout(() => setN((k) => k + 1), time + 120)
    return () => clearTimeout(t)
  }, [time, n])
  if (err) return <p className="sm mu">{err}</p>
  if (!g) return null
  const total = g.s.length,
    at = (e: PointerEvent): P => {
      const r = box.current!.getBoundingClientRect(),
        k = 1024 / r.width
      return [Math.round((e.clientX - r.left) * k), Math.round(900 - (e.clientY - r.top) * k)]
    }
  const begin = (m: 'play' | 'draw') => {
    setMode(m)
    setN(0)
    setMiss(0)
    setInk([])
  }
  const lift = () => {
    if (!down.current) return
    down.current = false
    if (drawn.current.length > 1) {
      if (fits(drawn.current, g.m[n])) {
        setN(n + 1)
        setMiss(0)
      } else setMiss(miss + 1)
    }
    setInk([])
  }
  const id = `s${z.codePointAt(0)}`,
    ready = mode === 'show' || n >= total
  return (
    <section className="stack">
      <h2>Schreiben</h2>
      <div className="writebox">
        <svg
          ref={box}
          viewBox="0 0 1024 1024"
          role="img"
          aria-label={`Strichfolge von ${z}, ${total} ${total === 1 ? 'Strich' : 'Striche'}`}
          className={mode === 'draw' && n < total ? 'draw' : ''}
          // Sonst markiert oder zieht der Browser mitten im Strich, und der Rest kommt nicht mehr an.
          onMouseDown={(e) => mode === 'draw' && e.preventDefault()}
          onDragStart={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            if (mode !== 'draw' || n >= total) return
            e.currentTarget.setPointerCapture(e.pointerId)
            down.current = true
            drawn.current = [at(e)]
            setInk(drawn.current)
          }}
          onPointerMove={(e) => {
            if (down.current) {
              drawn.current = [...drawn.current, at(e)]
              setInk(drawn.current)
            }
          }}
          onPointerUp={(e) => {
            // Bewegungen kommen gebündelt an, das Ende des Strichs manchmal erst mit dem Loslassen.
            if (down.current) drawn.current = [...drawn.current, at(e)]
            lift()
          }}
          onPointerCancel={lift}
          onLostPointerCapture={lift}
        >
          <path className="guide" d="M512 0V1024M0 512H1024" />
          <g transform="translate(0 900) scale(1 -1)">
            {g.s.map((s, i) => (
              <path key={i} d={s} className={ready || i < n ? 'done' : 'todo'} />
            ))}
            {mode === 'play' && n < total && (
              <>
                <clipPath id={id}>
                  <path d={g.s[n]} />
                </clipPath>
                <path
                  key={n}
                  className="run"
                  clipPath={`url(#${id})`}
                  d={line(g.m[n])}
                  pathLength={1}
                  style={{ animationDuration: `${time}ms` }}
                />
              </>
            )}
            {mode === 'draw' && n < total && miss > 1 && <path className="hint" d={line(g.m[n])} />}
            {ink.length > 1 && <path className="ink" d={line(ink)} />}
          </g>
        </svg>
        <div className="stack grow">
          <p className="sm mu" role="status">
            {mode === 'draw'
              ? n >= total
                ? 'Geschafft, alle Striche stimmen.'
                : miss
                  ? miss > 1
                    ? `Strich ${n + 1}: Folge der Linie.`
                    : 'Noch einmal. Achte auf Anfang und Richtung.'
                  : `Zeichne Strich ${n + 1} von ${total}.`
              : `${total} ${total === 1 ? 'Strich' : 'Striche'}`}
          </p>
          <button className="sec" onClick={() => begin('play')}>
            Vormachen
          </button>
          <button className="sec" onClick={() => begin('draw')}>
            {mode === 'draw' ? 'Von vorn' : 'Selbst schreiben'}
          </button>
        </div>
      </div>
    </section>
  )
}
