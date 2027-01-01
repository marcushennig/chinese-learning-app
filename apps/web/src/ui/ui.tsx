import { createContext, useContext, type ReactNode } from 'react'
import { joinPy, type Err, type Word } from '../logic/core'
import { say } from '../services/speech'

export const de = (x: number, n = 1) => x.toFixed(n).replace('.', ',')
// Stand abrunden: 2,96 ist noch nicht HSK 3.
export const lvl = (x: number) => de(Math.floor(x * 10 + 1e-9) / 10)
export const ERR: Record<Err, string> = { m: 'Bedeutung', s: 'Aussprache', c: 'Verwechslung' }
export type View =
  | { v: 'home' | 'dict' | 'stats' | 'more' | 'learn' | 'place' | 'read' | 'gram' | 'family' | 'comics' }
  | { v: 'word'; z: string; from: View }
  | { v: 'text'; x: string; from: View }
  | { v: 'comic'; c: string; from: View }
  | { v: 'lesson'; g: string; from: View }
  | { v: 'topic'; t: string }
  | { v: 'drill'; d: 'say' | 'tone' | 'pair' }
export type Go = (v: View) => void

export const I = ({ d, s = 24 }: { d: string; s?: number }) => (
  <svg
    aria-hidden="true"
    width={s}
    height={s}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinejoin="round"
    strokeLinecap="round"
  >
    <path d={d} />
  </svg>
)
export const D = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  dict: 'M4 4h16v16H4zM12 4v16M4 12h16',
  stats: 'M4 4v16h16M7 7c2 6 6 9 12 9.5',
  more: 'M4 7h16M4 12h16M4 17h16',
  read: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14',
  gram: 'M3 4h7v6H3zM14 4h7v6h-7zM8 15h8v6H8zM6.500 10v2.500h11V10M12 12.500V15',
  plus: 'M12 5v14M5 12h14',
  cog: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1-4 4-5.500 8-5.500s7 1.500 8 5.500',
  trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
  back: 'M15 5l-7 7 7 7',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  mic: 'M12 4a2.500 2.500 0 0 0-2.500 2.500v5a2.500 2.500 0 0 0 5 0v-5A2.500 2.500 0 0 0 12 4zM6 11a6 6 0 0 0 12 0M12 17v4',
  stop: 'M7 7h10v10H7z',
  close: 'M6 6l12 12M18 6L6 18',
  say: 'M4 9.5h3.500L12 6v12l-4.500-3.500H4zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11',
  find: 'M10.500 16a5.500 5.500 0 1 0 0-11 5.500 5.500 0 0 0 0 11zM15 15l5 5',
}
export const Say = ({ t }: { t: string }) => (
  <button className="ico lc" aria-label={`${t} anhören`} onClick={() => say(t)}>
    <I d={D.say} s={22} />
  </button>
)
export const mean = (w: Word, en: boolean) => (en ? w.en : w.de || w.en)

/** Öffnet die Wortsuche über der aktuellen Ansicht. */
export const FindCtx = createContext(() => {})
export const FindBtn = ({ className = '' }: { className?: string }) => {
  const open = useContext(FindCtx)
  return (
    <button className={`ico mu ${className}`} aria-label="Wort suchen" onClick={open}>
      <I d={D.find} />
    </button>
  )
}

export const Head = ({
  t,
  sub,
  back,
  right,
  find = true,
}: {
  t: string
  sub?: string
  back?: () => void
  right?: ReactNode
  find?: boolean
}) => (
  <header className="row" style={{ gap: 4 }}>
    {back && (
      <button className="ico" style={{ marginLeft: -12 }} aria-label="Zurück" onClick={back}>
        <I d={D.back} />
      </button>
    )}
    <div className="grow">
      <h1>{t}</h1>
      {sub && <div className="sm mu">{sub}</div>}
    </div>
    {find && <FindBtn className="narrow-only" />}
    {right}
  </header>
)

export function Seg<T extends string | number>({
  v,
  set,
  o,
}: {
  v: T
  set: (v: T) => void
  o: [T, string][]
}) {
  return (
    <div className="seg" role="group">
      {o.map(([k, l]) => (
        <button key={k} aria-pressed={k === v} onClick={() => set(k)}>
          {l}
        </button>
      ))}
    </div>
  )
}

/** Schließende Satzzeichen gehören ans Wort davor, sonst rutschen sie allein in die nächste Zeile. */
export const closing = (s = '') => /^[，。！？；：、”’》）…,.!?;:]*/.exec(s)![0]
export const Ruby = ({
  toks,
  bad,
  className = 'hz sent',
}: {
  toks: [string, string][]
  bad?: Set<number>
  className?: string
}) => {
  let i = 0
  return (
    <span className={className}>
      {toks.map(([z, py], k) =>
        py ? (
          <span className="tok" key={k}>
            <ruby>
              {[...z].map((c) => {
                const b = bad?.has(i)
                return (
                  <span key={i++} className={b ? 'bad' : ''}>
                    {c}
                  </span>
                )
              })}
              <rt>{joinPy(py)}</rt>
            </ruby>
            {!toks[k + 1]?.[1] && closing(toks[k + 1]?.[0])}
          </span>
        ) : (
          <span key={k}>{toks[k - 1]?.[1] ? z.slice(closing(z).length) : z}</span>
        ),
      )}
    </span>
  )
}
