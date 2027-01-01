// Kurze Übungen: auf Chinesisch sagen, Töne hören, Verwechslungen. Einzeln und in der Lerneinheit.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { joinPy, says, type Word } from '../logic/core'
import { loadExamples } from '../logic/examples-data'
import { quizzes, shuffle, type Quiz } from '../logic/pairs'
import { Recorder } from '../ui/Recorder'
import { RootLine } from '../ui/Roots'
import { play, say, TONES } from '../services/speech'
import { log, sync, useApp } from '../services/store'
import { tones } from '../logic/text'
import { D, FindBtn, I, mean, Say } from '../ui/ui'

/** Tasten 1 bis 4, außer beim Tippen und unter der Wortsuche */
function useKeys(n: number, run: (i: number) => void) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
      if ((e.target as Element).closest?.('input, textarea')) return
      const i = ['1', '2', '3', '4'].indexOf(e.key)
      if (i >= 0 && i < n) run(i)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })
}

export function SayCard({ w, next }: { w: Word; next: (ok: boolean) => void }) {
  const a = useApp(),
    [open, setOpen] = useState(false),
    t0 = useRef(Date.now()),
    ms = useRef(0),
    n = [...w.z].length
  const grade = (ok: boolean) => {
    void log([{ k: 'say', z: w.z, g: ok ? 3 : 1, ms: ms.current }])
    next(ok)
  }
  useKeys(open ? 2 : 0, (i) => grade(i === 1))
  return (
    <>
      <section className="card grow" style={{ justifyContent: 'center', textAlign: 'center', gap: 14 }}>
        <span className="sm lc">Wie heißt das auf Chinesisch?</span>
        <h1 style={{ fontSize: 28 }}>{mean(w, a.set.en)}</h1>
        <span className="sm mu">{n === 1 ? 'ein Zeichen' : `${n} Zeichen`}. Sag es laut.</span>
        {open && (
          <div className="stack" style={{ alignItems: 'center' }}>
            <div className="hz" style={{ fontSize: 60, lineHeight: 1.2 }} lang="zh-CN">
              {w.z}
            </div>
            <div className="row" style={{ gap: 4 }}>
              <span style={{ fontSize: 24, fontWeight: 500 }}>{joinPy(w.py)}</span>
              <Say t={w.z} />
            </div>
          </div>
        )}
      </section>
      <Recorder />
      {open ? (
        <div className="row dock">
          <button className="sec grow g1" onClick={() => grade(false)}>
            <kbd>1</kbd>Nicht gewusst
          </button>
          <button className="main grow g4" onClick={() => grade(true)}>
            <kbd>2</kbd>Gewusst
          </button>
        </div>
      ) : (
        <button
          className="main"
          autoFocus
          onClick={() => {
            ms.current = Date.now() - t0.current
            setOpen(true)
            say(w.z)
          }}
        >
          Aufdecken
        </button>
      )}
    </>
  )
}

export function PairCard({ q, next }: { q: Quiz; next: (ok: boolean) => void }) {
  const a = useApp(),
    [pick, setPick] = useState(''),
    t0 = useRef(Date.now()),
    opts = useMemo(() => [q.z, q.o].sort(), [q]),
    [l, r] = q.zh.split(q.z)
  const choose = (z: string) => {
    if (pick) return
    setPick(z)
    void log([{ k: 'ear', m: 'pair', z: q.z, a: z, ms: Date.now() - t0.current }])
    say(q.zh)
  }
  useKeys(2, (i) => choose(opts[i]))
  return (
    <>
      <section className="card grow" style={{ justifyContent: 'center', gap: 16 }}>
        <span className="sm lc">{q.own ? 'Das hast du schon verwechselt' : 'Leicht zu verwechseln'}</span>
        <h1 style={{ fontSize: 22 }}>Welches Zeichen passt?</h1>
        <div className="hz" style={{ fontSize: 28, lineHeight: 1.6 }} lang="zh-CN">
          {l}
          <span className={`gap${pick ? (pick === q.z ? ' okc' : ' err') : ''}`}>{pick ? q.z : '？'}</span>
          {r}
        </div>
        <div className="mu">{q.de}</div>
        {pick && (
          <h2 className={pick === q.z ? 'okc' : 'err'} role="status">
            {pick === q.z ? 'Richtig' : `${q.z} ist richtig, nicht ${pick}`}
          </h2>
        )}
        <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          {opts.map((z, i) =>
            pick ? (
              <div key={z} className="card" style={{ background: 'var(--s2)', gap: 4 }}>
                <span className="hz" style={{ fontSize: 40 }}>
                  {z}
                </span>
                <span>
                  {a.d.charPy.get(z)}{' '}
                  <span className="sm mu">{a.d.byZ.has(z) ? mean(a.d.byZ.get(z)!, a.set.en) : ''}</span>
                </span>
                <RootLine z={z} />
              </div>
            ) : (
              <button
                key={z}
                className="card hz"
                style={{ background: 'var(--s2)', fontSize: 54, placeItems: 'center' }}
                aria-keyshortcuts={String(i + 1)}
                onClick={() => choose(z)}
              >
                {z}
              </button>
            ),
          )}
        </div>
      </section>
      {pick && (
        <button className="main" autoFocus onClick={() => next(pick === q.z)}>
          Weiter
        </button>
      )}
    </>
  )
}

const TONE = ['hoch und gleich', 'steigend', 'tief, fällt und steigt', 'fallend']
function ToneCard({ s, t, next }: { s: string; t: string; next: (ok: boolean) => void }) {
  const [pick, setPick] = useState(''),
    [bad, setBad] = useState(false),
    t0 = useRef(Date.now()),
    hear = (x: string, slow = false) => {
      setBad(false)
      play(`syl/${s}${x}`, slow, () => setBad(true))
    }
  useEffect(() => hear(t), [s, t]) // eslint-disable-line
  const choose = (x: string) => {
    if (pick) return hear(x)
    setPick(x)
    void log([{ k: 'ear', m: 'tone', z: s + t, a: s + x, ms: Date.now() - t0.current }])
    if (x !== t) hear(t)
  }
  useKeys(4, (i) => TONES[s].includes(String(i + 1)) && choose(String(i + 1)))
  return (
    <>
      <h1 style={{ fontSize: 22 }}>Welchen Ton hörst du?</h1>
      <div className="row">
        <button className="main row" style={{ justifyContent: 'center' }} onClick={() => hear(t)}>
          <I d={D.say} s={22} />
          Anhören
        </button>
        <button className="sec" style={{ minHeight: 54 }} onClick={() => hear(t, true)}>
          Langsam
        </button>
      </div>
      {bad && <p className="sm err">Die Aufnahme ist gerade nicht erreichbar.</p>}
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
        {[...TONES[s]].map((x) => (
          <button
            key={x}
            className={`card tone${pick && x === t ? ' good' : pick === x ? ' bad' : ''}`}
            aria-keyshortcuts={x}
            onClick={() => choose(x)}
          >
            <b>{tones(s + x)}</b>
            <span className="sm mu">
              {x}. Ton, {TONE[+x - 1]}
            </span>
          </button>
        ))}
      </div>
      {pick && (
        <section className="stack" role="status">
          <h2 className={pick === t ? 'okc' : 'err'}>
            {pick === t ? 'Richtig' : `Es war der ${t}. Ton: ${tones(s + t)}`}
          </h2>
          <p className="sm mu">Tippe die Töne an, um sie zu vergleichen.</p>
          <button className="main" autoFocus onClick={() => next(pick === t)}>
            Weiter
          </button>
        </section>
      )}
    </>
  )
}

export type DrillKind = 'say' | 'tone' | 'pair'
export function DrillView({ d, done }: { d: DrillKind; done: () => void }) {
  const a = useApp(),
    [i, setI] = useState(0),
    [ok, setOk] = useState(0),
    [pairs, setPairs] = useState<Quiz[] | null>(null)
  const [words] = useState(() => (d === 'say' ? says(a.st, a.d, a.set, Date.now(), [], 10) : [])),
    [syl] = useState(() =>
      shuffle(Object.keys(TONES).filter((s) => TONES[s].length > 1))
        .slice(0, 10)
        .map((s) => ({ s, t: TONES[s][Math.floor(Math.random() * TONES[s].length)] })),
    )
  useEffect(() => {
    if (d !== 'pair') return
    let on = true
    loadExamples()
      .catch(() => new Map())
      .then((ex) => on && setPairs(quizzes(a.st, a.d, ex, 10)))
    return () => {
      on = false
    }
  }, []) // eslint-disable-line
  const n = d === 'say' ? words.length : d === 'tone' ? syl.length : (pairs?.length ?? 0),
    next = (r: boolean) => {
      if (r) setOk(ok + 1)
      setI(i + 1)
      scrollTo(0, 0)
    },
    end = () => {
      void sync()
      done()
    }
  let body: ReactNode
  if (d === 'pair' && !pairs) body = <p className="mu">Übung wird vorbereitet …</p>
  else if (!n)
    body = (
      <p className="mu">
        {d === 'say'
          ? 'Hier erscheinen Wörter, die du beim Lesen schon sicher kennst. Lerne noch ein paar Tage weiter.'
          : 'Dafür kennst du noch zu wenige Zeichen. Lerne noch ein paar Tage weiter.'}
      </p>
    )
  else if (i >= n)
    body = (
      <div className="stack" style={{ margin: 'auto 0', textAlign: 'center' }}>
        <h1>Geschafft</h1>
        <p>
          {ok} von {n} richtig
        </p>
        <button className="main" autoFocus onClick={end}>
          Fertig
        </button>
      </div>
    )
  else if (d === 'say') body = <SayCard key={i} w={words[i]} next={next} />
  else if (d === 'pair') body = <PairCard key={i} q={pairs![i]} next={next} />
  else body = <ToneCard key={i} s={syl[i].s} t={syl[i].t} next={next} />
  return (
    <main className="col full">
      <header className="row">
        <button className="ico" style={{ marginLeft: -12 }} aria-label="Beenden" onClick={end}>
          <I d={D.close} />
        </button>
        <div className="bar grow">
          <i style={{ width: `${(i / Math.max(1, n)) * 100}%` }} />
        </div>
        <span className="mono sm mu">
          {Math.min(i + 1, n)} / {n}
        </span>
        <FindBtn />
      </header>
      {body}
    </main>
  )
}
