import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Forget } from '../ui/charts'
import {
  align,
  DAY,
  f,
  joinPy,
  plain,
  queue,
  strip,
  type Err,
  type Ev,
  type Sent,
  type Word,
} from '../logic/core'
import { PairCard, SayCard } from './Drill'
import { ExampleList, Gloss } from '../ui/Examples'
import { loadExamples } from '../logic/examples-data'
import { Build, LessonBody, useSuggest } from './Gram'
import { usePick } from './Home'
import { quizzes, type Quiz } from '../logic/pairs'
import { Reader, useLex } from './Read'
import { Report } from '../ui/Report'
import { RootLine } from '../ui/Roots'
import { say, useSpeech } from '../services/speech'
import { log, sync, useApp } from '../services/store'
import { readingTokens } from '../logic/text'
import { D, ERR, I, mean, Ruby, Say, FindBtn } from '../ui/ui'

export function Learn({ done }: { done: () => void }) {
  const a = useApp(),
    [q] = useState(() => queue(a.st, a.d, a.set, Date.now())),
    [cards, setCards] = useState(q.cards),
    [i, setI] = useState(0),
    [si, setSi] = useState(0),
    [vi, setVi] = useState(0), // gesprochene Wörter
    [pi, setPi] = useState(0), // Verwechslungen
    [pairs, setPairs] = useState<Quiz[]>([]),
    [ok, setOk] = useState({ n: 0, r: 0 }),
    // Stand vor jeder Karte, damit sich ein Fehlgriff zurücknehmen lässt
    [past, setPast] = useState<
      { evs?: Promise<Ev[]>; cards: Word[]; i: number; ok: { n: number; r: number }; again: Set<string> }[]
    >([])
  const [g] = useState(useSuggest().due),
    [gnew] = useState(() => !!g && !a.st.gram.has(g)),
    [text] = useState(usePick()),
    [gd, setGd] = useState(false),
    [rd, setRd] = useState(false)
  const sents = g ? [] : q.sents,
    again = useRef(new Set<string>()),
    total = cards.length + q.says.length + pairs.length + sents.length + (g ? 1 : 0) + (text ? 1 : 0),
    pos = i + vi + pi + si + (g && gd ? 1 : 0) + (rd ? 1 : 0)
  useEffect(() => {
    let on = true
    loadExamples().then(
      (ex) => on && setPairs(quizzes(a.st, a.d, ex, 2)),
      () => {},
    )
    return () => {
      on = false
    }
  }, []) // eslint-disable-line
  const mark = (r: boolean) => setOk((o) => ({ n: o.n + 1, r: o.r + (r ? 1 : 0) }))
  const step = (evs?: Promise<Ev[]>) => {
    setPast((p) => [...p, { evs, cards, i, ok, again: new Set(again.current) }])
    setI(i + 1)
    scrollTo(0, 0)
  }
  const undo = async () => {
    const b = past.at(-1)
    if (!b) return
    setPast(past.slice(0, -1))
    again.current = b.again
    setCards(b.cards)
    setI(b.i)
    setOk(b.ok)
    const evs = await b.evs
    if (evs) await log(evs.map((e) => ({ k: 'undo' as const, x: e.id })))
  }
  // Solange nach den Karten noch nichts anderes erledigt ist
  const canUndo = past.length > 0 && !gd && !rd && vi + pi + si === 0
  let body: ReactNode
  if (i < cards.length) {
    const w = cards[i],
      rep = again.current.has(w.z)
    body = (
      <Card
        key={`${i}${w.z}`}
        w={w}
        rep={rep}
        pause={() => step(log([{ k: 'mark', z: w.z, pause: true }]))}
        answer={(g, e, ms) => {
          step(rep ? undefined : log([{ k: 'rev', z: w.z, g, ms, ...(e ? { e } : {}) }]))
          if (!rep) mark(g > 1)
          if (g === 1) {
            again.current.add(w.z)
            setCards((c) => {
              const n = [...c]
              n.splice(Math.min(n.length, i + 6), 0, w)
              return n
            })
          }
        }}
      />
    )
  } else if (g && !gd)
    body = gnew ? (
      <>
        <h1>Grammatik</h1>
        <LessonBody
          g={g}
          onDone={() => {
            setGd(true)
            scrollTo(0, 0)
          }}
        />
      </>
    ) : (
      <Build
        g={g}
        big
        onDone={() => {
          setGd(true)
          scrollTo(0, 0)
        }}
      />
    )
  else if (vi < q.says.length)
    body = (
      <SayCard
        key={`s${vi}`}
        w={q.says[vi]}
        next={(r) => {
          mark(r)
          setVi(vi + 1)
          scrollTo(0, 0)
        }}
      />
    )
  else if (pi < pairs.length)
    body = (
      <PairCard
        key={`p${pi}`}
        q={pairs[pi]}
        next={(r) => {
          mark(r)
          setPi(pi + 1)
          scrollTo(0, 0)
        }}
      />
    )
  else if (si < sents.length)
    body = (
      <Type
        key={si}
        s={sents[si]}
        skip={() => {
          setSi(sents.length)
          scrollTo(0, 0)
        }}
        next={(r) => {
          mark(r)
          setSi(si + 1)
          scrollTo(0, 0)
        }}
      />
    )
  else if (text && !rd)
    body = (
      <Reader
        x={text.t.x}
        onDone={() => {
          setRd(true)
          scrollTo(0, 0)
        }}
      />
    )
  else
    body = (
      <div className="stack" style={{ margin: 'auto 0', textAlign: 'center' }}>
        <h1>Geschafft</h1>
        <p>
          {ok.r} von {ok.n} richtig
        </p>
        <p className="sm mu">
          {ok.n - ok.r > 0 ? 'Was gefehlt hat, kommt morgen wieder.' : 'Morgen geht es weiter.'}
        </p>
        <button
          className="main"
          onClick={() => {
            void sync()
            done()
          }}
        >
          Fertig
        </button>
      </div>
    )
  return (
    <main className="col full learn">
      <header className="row">
        <button
          className="ico"
          style={{ marginLeft: -12 }}
          aria-label="Beenden"
          onClick={() => {
            void sync()
            done()
          }}
        >
          <I d={D.close} />
        </button>
        <div className="bar grow">
          <i style={{ width: `${(pos / Math.max(1, total)) * 100}%` }} />
        </div>
        {canUndo && (
          <button className="ico mu" aria-label="Letzte Antwort zurücknehmen" onClick={() => void undo()}>
            <I d={D.undo} s={20} />
          </button>
        )}
        <span className="mono sm mu">
          {Math.min(pos + 1, total)} / {total}
        </span>
        <FindBtn />
      </header>
      {body}
    </main>
  )
}

function Card({
  w,
  rep,
  answer,
  pause,
}: {
  w: Word
  rep: boolean
  answer: (g: 1 | 2 | 3 | 4, e: Err | undefined, ms: number) => void
  pause: () => void
}) {
  const a = useApp(),
    t0 = useRef(Date.now()),
    ms = useRef(0),
    [step, setStep] = useState<'ask' | 'show' | 'why'>('ask')
  const c = a.st.rec.get(w.z),
    now = Date.now(),
    isNew = !c,
    n = [...w.z].length
  const ivl = useMemo(
    () =>
      ([1, 2, 3, 4] as const).map((g) => {
        const r = f.next(
          c ?? {
            due: new Date(now),
            stability: 0,
            difficulty: 0,
            elapsed_days: 0,
            scheduled_days: 0,
            learning_steps: 0,
            reps: 0,
            lapses: 0,
            state: 0,
          },
          new Date(now),
          g,
        ).card
        return Math.max(1, r.scheduled_days)
      }),
    [w.z],
  ) // eslint-disable-line
  const fo = a.st.found.get(w.z),
    { lex } = useLex()
  const show = () => {
    ms.current = Date.now() - t0.current
    setStep('show')
    say(w.z)
  }
  const grade = (g: 1 | 2 | 3 | 4) =>
    g === 1 && !isNew && !rep ? setStep('why') : answer(g, g === 1 && !rep ? 'm' : undefined, ms.current)
  // Am Computer: 1 bis 4 bewerten, danach 1 bis 3 für die Fehlerart
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return // Die Wortsuche liegt darüber
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      const n = '1234'.indexOf(e.key)
      if (n < 0 || e.key === '' || step === 'ask') return
      if (step === 'why') {
        if (n < 3) answer(1, (['m', 's', 'c'] as const)[n], ms.current)
      } else grade(rep && n > 0 ? 3 : ((n + 1) as 1 | 2 | 3 | 4))
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })
  return (
    <>
      <section className={`card grow lcard${step === 'ask' ? '' : ' open'}`}>
        <div className="lfront">
          <span className="sm lc" style={{ minHeight: 20 }}>
            {rep ? 'Noch einmal' : isNew ? 'Neues Wort' : ''}
          </span>
          <div className={`hz big l${n}`} lang="zh-CN">
            {w.z}
          </div>
          {step !== 'ask' && (
            <>
              <div className="row" style={{ gap: 4 }}>
                <span style={{ fontSize: 24, fontWeight: 500 }}>{joinPy(w.py)}</span>
                <Say t={w.z} />
              </div>
              <div style={{ fontSize: 19, textAlign: 'center' }}>{mean(w, a.set.en)}</div>
              {n > 1 ? (
                <div className="stack" style={{ width: '100%', gap: 8, marginTop: 8 }}>
                  {[...w.z].map((ch, k) => (
                    <div
                      key={k}
                      style={{
                        background: 'var(--s2)',
                        borderRadius: 12,
                        padding: '8px 12px',
                        alignItems: 'start',
                      }}
                      className="row"
                    >
                      <span className="hz" style={{ fontSize: 26 }}>
                        {ch}
                      </span>
                      <span className="sm grow">
                        {w.py.split(' ')[k]}{' '}
                        <span className="mu">
                          {(a.d.byZ.get(ch) ? mean(a.d.byZ.get(ch)!, a.set.en) : '').split(/[;,]/)[0]}
                        </span>
                        <RootLine z={ch} />
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div
                  style={{ width: '100%', background: 'var(--s2)', borderRadius: 12, padding: '8px 12px' }}
                >
                  <RootLine z={w.z} />
                </div>
              )}
            </>
          )}
        </div>
        {step !== 'ask' && (
          <div className="lback">
            {fo && (
              <div style={{ width: '100%', borderTop: '1px solid var(--line)', paddingTop: 8, marginTop: 8 }}>
                <Gloss toks={readingTokens(fo.s, a.d, lex)} />
                <div className="sm mu">Hier hast du das Wort gefunden</div>
              </div>
            )}
            <div style={{ width: '100%' }}>
              <ExampleList w={w} />
            </div>
            {c?.last_review && !rep && (
              <div style={{ width: '100%', marginTop: 'auto' }}>
                <Forget t={(now - +c.last_review) / DAY} S={c.stability} now={now} h={160} />
              </div>
            )}
          </div>
        )}
      </section>
      {step === 'ask' && (
        <button className="main" autoFocus onClick={show}>
          Aufdecken
        </button>
      )}
      {step === 'show' &&
        (rep ? (
          <div className="row dock">
            <button className="sec grow g1" onClick={() => grade(1)}>
              Noch nicht
            </button>
            <button className="main grow g4" onClick={() => grade(3)}>
              Gewusst
            </button>
          </div>
        ) : (
          <div className="grades dock">
            {(['Nochmal', 'Schwer', 'Gut', 'Leicht'] as const).map((l, k) => (
              <button
                key={l}
                className={`g${k + 1}`}
                aria-keyshortcuts={String(k + 1)}
                onClick={() => grade((k + 1) as 1 | 2 | 3 | 4)}
              >
                <kbd>{k + 1}</kbd>
                {l}
                <small>
                  {ivl[k]} {ivl[k] === 1 ? 'Tag' : 'Tage'}
                </small>
              </button>
            ))}
          </div>
        ))}
      {step === 'show' && !rep && (
        <button className="sm mu" style={{ minHeight: 36 }} onClick={pause}>
          Diese Karte pausieren
        </button>
      )}
      {step === 'show' && !rep && <Report z={w.z} />}
      {step === 'why' && (
        <div className="stack">
          <div>Was hat gefehlt?</div>
          <div className="grades" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
            {(['m', 's', 'c'] as Err[]).map((e, k) => (
              <button
                key={e}
                style={{ fontSize: 14, fontWeight: 500 }}
                onClick={() => answer(1, e, ms.current)}
              >
                <kbd>{k + 1}</kbd>
                {ERR[e]}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

function Type({ s, next, skip }: { s: Sent; next: (ok: boolean) => void; skip: () => void }) {
  const a = useApp(),
    { missing } = useSpeech(),
    [v, setV] = useState(''),
    [res, setRes] = useState<null | {
      ok: boolean
      bad: Set<number>
      pairs: [string, string][]
      none: boolean
    }>(null),
    t0 = useRef(Date.now())
  useEffect(() => {
    const t = setTimeout(() => say(s.zh), 250)
    return () => clearTimeout(t)
  }, [s])
  const check = (ans: string) => {
    const want = strip(s.zh),
      got = align(want, strip(ans)),
      bad = new Set<number>(),
      pairs: [string, string][] = []
    ;[...want].forEach((c, i) => {
      if (got[i] !== c) {
        bad.add(i)
        const g = got[i]
        if (g && plain(a.d.charPy.get(g) ?? '') === plain(a.d.charPy.get(c) ?? '?')) pairs.push([c, g])
      }
    })
    void log([{ k: 'typ', s: s.zh, a: ans, ms: Date.now() - t0.current }])
    setRes({ ok: !bad.size && strip(ans).length === want.length, bad, pairs, none: !strip(ans) })
  }
  return (
    <form
      className="stack grow"
      style={{ gap: 16 }}
      onSubmit={(e) => {
        e.preventDefault()
        if (res) next(res.ok)
        else if (strip(v)) check(v)
      }}
    >
      <h1 style={{ fontSize: 22 }}>Was hörst du?</h1>
      {missing && (
        <div className="note stack">
          <span>
            Auf diesem Gerät fehlt eine chinesische Stimme. Installiere „Chinesisch (Festland)“ in den
            Einstellungen für Sprachausgabe.
          </span>
          <button type="button" className="sec" onClick={skip}>
            Hörsätze überspringen
          </button>
        </div>
      )}
      <div className="row">
        <button
          type="button"
          className="main row"
          style={{ justifyContent: 'center' }}
          onClick={() => say(s.zh)}
        >
          <I d={D.say} s={22} />
          Anhören
        </button>
        <button type="button" className="sec" style={{ minHeight: 54 }} onClick={() => say(s.zh, 0.5)}>
          Langsam
        </button>
      </div>
      <label className="stack sm mu" style={{ gap: 6 }}>
        Mit der Pinyin-Tastatur tippen
        <input
          className="field hz"
          style={{ fontSize: 24, minHeight: 60, color: 'var(--tx)' }}
          lang="zh-CN"
          autoComplete="off"
          autoCorrect="off"
          value={v}
          readOnly={!!res}
          onChange={(e) => setV(e.target.value)}
        />
      </label>
      {res && (
        <section className="card" role="status">
          <h2 className={res.ok ? 'okc' : ''}>
            {res.ok
              ? 'Richtig'
              : res.none
                ? 'So wäre es richtig'
                : res.bad.size
                  ? 'Fast richtig'
                  : 'Ein Zeichen zu viel'}
          </h2>
          <Ruby toks={s.toks} bad={res.bad} />
          <div className="sm mu">{s.de}</div>
        </section>
      )}
      {res?.pairs.map(([x, y]) => (
        <section key={x} className="stack">
          <h2>Diese beiden klingen ähnlich</h2>
          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            {[x, y].map((z) => (
              <div key={z} className="card" style={{ gap: 2 }}>
                <span className="hz" style={{ fontSize: 54, lineHeight: 1.3 }}>
                  {z}
                </span>
                <b style={{ fontWeight: 500 }}>{a.d.charPy.get(z)}</b>
                <span className="sm mu">{a.d.byZ.get(z) ? mean(a.d.byZ.get(z)!, a.set.en) : ''}</span>
              </div>
            ))}
          </div>
        </section>
      ))}
      <div className="stack" style={{ marginTop: 'auto' }}>
        {res ? (
          <button className="main" type="submit" autoFocus>
            Weiter
          </button>
        ) : (
          <>
            <button className="main" type="submit" disabled={!strip(v)}>
              Prüfen
            </button>
            <button type="button" className="sec" onClick={() => check('')}>
              Weiß ich nicht
            </button>
          </>
        )}
      </div>
    </form>
  )
}
