import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Forget } from '../ui/charts'
import {
  align,
  DAY,
  dayOf,
  f,
  joinPy,
  plain,
  queue,
  strip,
  type Err,
  type Ev,
  type Sent,
  type Word,
  streak,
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
import { Ring } from '../ui/Ring'
import { Week } from '../ui/Week'
import { root } from '../logic/origin'
import { useWide } from '../ui/useWide'
import { finish, started, useClock, useFixed, useKept, useLate } from '../services/spot'
import { log, peek, record, sync, useApp } from '../services/store'
import { allTexts } from '../content/texts'
import { answered, pile } from '../logic/spot'
import { readingTokens } from '../logic/text'
import { D, ERR, I, mean, Ruby, Say, FindBtn } from '../ui/ui'

/** Auswahl der Einheit. Sie wird gemerkt, denn neu berechnet käme auf einem anderen Gerät etwas anderes heraus. */
type Plan = {
  cards: string[]
  says: string[]
  sents: string[]
  g: string | null
  gnew: boolean
  text?: string
}
/** Schritt zum Zurücknehmen: Ereignisse, Position und was danach wieder eingereiht wurde */
type Back = { ids: string[]; i: number; ok: { n: number; r: number }; extra: number; again?: string }
const UNDO = 10

export function Learn({ done }: { done: () => void }) {
  const a = useApp(),
    suggest = useSuggest().due,
    pick = usePick(),
    plan = useFixed<Plan>('plan', () => {
      const q = queue(a.st, a.d, a.set, Date.now())
      return {
        cards: q.cards.map((w) => w.z),
        says: q.says.map((w) => w.z),
        sents: suggest ? [] : q.sents.map((s) => s.zh),
        g: suggest,
        gnew: !!suggest && !a.st.gram.has(suggest),
        text: pick?.t.x,
      }
    }),
    [pairs, setPairs] = useLate<Quiz[]>('pairs'),
    [extra, setExtra] = useKept<[number, string][]>('extra', []),
    [again, setAgain] = useKept<string[]>('again', []),
    cards = pile(plan.cards, extra)
  /** Nächste Karte. Was inzwischen auf einem anderen Gerät beantwortet oder pausiert wurde, entfällt. */
  const skip = (from: number, rep: string[], list: string[]) => {
    const gone = answered(peek().evs, started())
    let n = from
    while (
      n < list.length &&
      (!a.d.byZ.has(list[n]) || (!rep.includes(list[n]) && (gone.has(list[n]) || a.st.paused.has(list[n]))))
    )
      n++
    return n
  }
  const [i0, setI] = useKept('i', 0),
    [first] = useState(() => skip(i0, again, cards)),
    opened = useRef(false), // übersprungen wird nur beim Öffnen, danach darf es auch zurückgehen
    i = opened.current ? i0 : Math.max(i0, first),
    [si, setSi] = useKept('si', 0),
    [vi, setVi] = useKept('vi', 0), // gesprochene Wörter
    [pi, setPi] = useKept('pi', 0), // Verwechslungen
    [ok, setOk] = useKept('ok', { n: 0, r: 0 }),
    // Stand vor jeder Karte, damit sich ein Fehlgriff zurücknehmen lässt
    [past, setPast] = useKept<Back[]>('past', []),
    [turn, setTurn] = useKept('turn', 0), // nach dem Zurücknehmen beginnt die Karte verdeckt
    [gd, setGd] = useKept('gd', false),
    [rd, setRd] = useKept('rd', false)
  const { g, gnew } = plan,
    says = plan.says.flatMap((z) => a.d.byZ.get(z) ?? []),
    sents = plan.sents.flatMap((zh) => a.d.sents.find((s) => s.zh === zh) ?? []),
    text = plan.text && allTexts(a.st.texts).some((t) => t.x === plan.text) ? plan.text : undefined,
    duels = pairs ?? [],
    total = cards.length + says.length + duels.length + sents.length + (g ? 1 : 0) + (text ? 1 : 0),
    pos = i + vi + pi + si + (g && gd ? 1 : 0) + (rd ? 1 : 0),
    over = pos >= total
  useLayoutEffect(() => {
    opened.current = true
    if (i > i0) setI(i)
  }, []) // eslint-disable-line
  useEffect(() => {
    if (pairs) return
    let on = true
    loadExamples().then(
      (ex) => on && setPairs(quizzes(a.st, a.d, ex, 2)),
      () => {},
    )
    return () => {
      on = false
    }
  }, []) // eslint-disable-line
  // Wer jetzt das Gerät wechselt, soll nicht noch einmal „Geschafft“ sehen.
  useEffect(() => {
    if (over) finish()
  }, [over])
  const end = () => {
    finish()
    void sync(true)
    done()
  }
  const mark = (r: boolean) => setOk((o) => ({ n: o.n + 1, r: o.r + (r ? 1 : 0) }))
  const step = (evs: Ev[], more = extra, rep = again) => {
    const added = rep.length > again.length ? rep.at(-1) : undefined
    setPast((p) => [
      ...p.slice(1 - UNDO),
      { ids: evs.map((e) => e.id), i, ok, extra: extra.length, ...(added ? { again: added } : {}) },
    ])
    setExtra(more)
    setAgain(rep)
    setI(skip(i + 1, rep, pile(plan.cards, more)))
    scrollTo(0, 0)
  }
  const undo = async () => {
    const b = past.at(-1)
    if (!b) return
    setPast(past.slice(0, -1))
    setAgain(again.filter((z) => z !== b.again))
    setExtra(extra.slice(0, b.extra))
    setI(b.i)
    setTurn((n) => n + 1)
    setOk(b.ok)
    if (b.ids.length) await log(b.ids.map((x) => ({ k: 'undo' as const, x })))
  }
  // Solange nach den Karten noch nichts anderes erledigt ist
  const canUndo = past.length > 0 && !gd && !rd && vi + pi + si === 0
  let body: ReactNode
  if (i < cards.length) {
    const z = cards[i],
      rep = again.includes(z)
    body = (
      <Card
        key={`${i}${z}${turn}`}
        id={`${i}${z}${turn}`}
        w={a.d.byZ.get(z)!}
        rep={rep}
        pause={() => step(record([{ k: 'mark', z, pause: true }]).evs)}
        answer={(g, e, ms) => {
          const evs = rep ? [] : record([{ k: 'rev', z, g, ms, ...(e ? { e } : {}) }]).evs
          if (!rep) mark(g > 1)
          if (g > 1) step(evs)
          else step(evs, [...extra, [i + 6, z]], rep ? again : [...again, z])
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
  else if (vi < says.length)
    body = (
      <SayCard
        key={`s${vi}`}
        w={says[vi]}
        next={(r) => {
          mark(r)
          setVi(vi + 1)
          scrollTo(0, 0)
        }}
      />
    )
  else if (pi < duels.length)
    body = (
      <PairCard
        key={`p${pi}`}
        q={duels[pi]}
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
        x={text}
        onDone={() => {
          setRd(true)
          scrollTo(0, 0)
        }}
      />
    )
  else body = <Ende ok={ok} again={[...new Set(again)]} end={end} />
  return (
    <main className="col full learn">
      <header className="row">
        <button className="ico" style={{ marginLeft: -12 }} aria-label="Beenden" onClick={end}>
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
  id,
  w,
  rep,
  answer,
  pause,
}: {
  id: string
  w: Word
  rep: boolean
  answer: (g: 1 | 2 | 3 | 4, e: Err | undefined, ms: number) => void
  pause: () => void
}) {
  const a = useApp(),
    clock = useClock('cardms', id),
    [{ step, ms }, set] = useKept<{ step: 'ask' | 'show' | 'why'; ms: number }>('card', { step: 'ask', ms: 0 }, id) // prettier-ignore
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
  // Am Handy steht zuerst nur das Wichtigste da. Am Computer ist Platz für alles.
  const [mehr, setMehr] = useKept('mehr', false, id),
    breit = useWide(),
    alles = mehr || breit,
    fo = a.st.found.get(w.z),
    { lex } = useLex()
  const show = () => {
    set({ step: 'show', ms: clock() })
    say(w.z)
  }
  const grade = (g: 1 | 2 | 3 | 4) =>
    g === 1 && !isNew && !rep ? set({ step: 'why', ms }) : answer(g, g === 1 && !rep ? 'm' : undefined, ms)
  // Am Computer: 1 bis 4 bewerten, danach 1 bis 3 für die Fehlerart
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return // Die Wortsuche liegt darüber
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      const n = '1234'.indexOf(e.key)
      if (n < 0 || e.key === '' || step === 'ask') return
      if (step === 'why') {
        if (n < 3) answer(1, (['m', 's', 'c'] as const)[n], ms)
      } else grade(rep && n > 0 ? 3 : ((n + 1) as 1 | 2 | 3 | 4))
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })
  return (
    <>
      {/* Die ganze Karte lässt sich antippen. Für Tastatur und Vorlesen gibt es den Knopf darunter. */}
      <section
        className={`card grow lcard${step === 'ask' ? ' zu' : ' open'}`}
        onClick={step === 'ask' ? show : undefined}
      >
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
              {alles || isNew ? (
                n > 1 ? (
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
                ) : root(w.z) ? (
                  <div
                    style={{ width: '100%', background: 'var(--s2)', borderRadius: 12, padding: '8px 12px' }}
                  >
                    <RootLine z={w.z} />
                  </div>
                ) : null
              ) : null}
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
              <ExampleList w={w} max={alles ? 3 : 1} />
            </div>
            {!alles && (
              <button className="mehr lc" onClick={() => setMehr(true)}>
                Mehr zu diesem Wort
              </button>
            )}
            {alles && c?.last_review && !rep && (
              <div style={{ width: '100%', marginTop: 'auto' }}>
                <Forget t={(now - +c.last_review) / DAY} S={c.stability} now={now} h={160} />
              </div>
            )}
          </div>
        )}
      </section>
      {step === 'show' && !rep && (
        <div className="neben">
          <button className="sm mu" onClick={pause}>
            Diese Karte pausieren
          </button>
          <Report z={w.z} />
        </div>
      )}
      {step === 'ask' && (
        <div className="dock">
          <button className="main" autoFocus onClick={show}>
            Aufdecken
          </button>
        </div>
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
      {step === 'why' && (
        <div className="dock" role="group" aria-label="Was hat gefehlt?">
          <div className="between">
            <b style={{ fontWeight: 600 }}>Was hat gefehlt?</b>
            <button className="sm mu" style={{ minHeight: 44 }} onClick={() => answer(1, undefined, ms)}>
              Überspringen
            </button>
          </div>
          <div className="grades drei">
            {(['m', 's', 'c'] as Err[]).map((e, k) => (
              <button key={e} onClick={() => answer(1, e, ms)}>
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

/** Abschluss: was geschafft ist, was wiederkommt */
function Ende({ ok, again, end }: { ok: { n: number; r: number }; again: string[]; end: () => void }) {
  const a = useApp(),
    today = a.st.days.get(dayOf(Date.now())) ?? 0,
    row = streak(a.st, Date.now()),
    q = ok.n ? ok.r / ok.n : 1
  return (
    <>
      <div className="ende">
        <Ring v={q} s={168}>
          <b>{Math.round(q * 100)} %</b>
          <span className="sm mu">
            {ok.r} von {ok.n} richtig
          </span>
        </Ring>
        <h1>Geschafft</h1>
        <p className="mu">
          {today >= a.set.goal
            ? 'Dein Tagesziel ist erreicht.'
            : `Heute ${today} von ${a.set.goal} Antworten.`}
          {row > 1 && ` ${row} Tage in Folge.`}
        </p>
        <Week st={a.st} />
        {again.length > 0 && (
          <section className="stack">
            <h2>Das kommt bald wieder</h2>
            <ul className="wieder">
              {again.slice(0, 12).map((z) => (
                <li key={z} className="hz" lang="zh-CN">
                  <ruby>
                    {z}
                    <rt>{joinPy(a.d.byZ.get(z)?.py ?? '')}</rt>
                  </ruby>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <div className="dock">
        <button className="main" autoFocus onClick={end}>
          Fertig
        </button>
      </div>
    </>
  )
}

function Type({ s, next, skip }: { s: Sent; next: (ok: boolean) => void; skip: () => void }) {
  const a = useApp(),
    { missing } = useSpeech(),
    [{ v, ans }, set] = useKept<{ v: string; ans: string | null }>('typ', { v: '', ans: null }, s.zh),
    clock = useClock('typms', s.zh)
  useEffect(() => {
    const t = setTimeout(() => say(s.zh), 250)
    return () => clearTimeout(t)
  }, [s])
  const res = useMemo(() => {
    if (ans === null) return null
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
    return { ok: !bad.size && strip(ans).length === want.length, bad, pairs, none: !strip(ans) }
  }, [ans, s]) // eslint-disable-line
  const check = (x: string) => {
    void log([{ k: 'typ', s: s.zh, a: x, ms: clock() }])
    set({ v, ans: x })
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
          onChange={(e) => set({ v: e.target.value, ans: null })}
        />
      </label>
      {res && (
        <section className="card" role="status">
          <h2 className={res.ok ? 'okc pop' : ''}>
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
      <div className="stack dock" style={{ marginTop: 'auto' }}>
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
