import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { moreExamples } from '../services/ai'
import { DAY, gramDue } from '../logic/core'
import {
  LESSONS,
  rich,
  ROLES,
  STAGES,
  toks,
  TOPICS,
  type Lesson,
  type Role,
  type Tk,
} from '../content/lessons'
import { say } from '../services/speech'
import { useClock, useKept } from '../services/spot'
import { log, useApp } from '../services/store'
import { allTexts } from '../content/texts'
import { Report } from '../ui/Report'
import { D, Head, I, type Go, type View } from '../ui/ui'

const st = (c: Role) => ({
  background: `color-mix(in srgb, var(--${c}) 18%, transparent)`,
  color: `var(--${c})`,
})
const Cn = ({ s }: { s: string | Tk[] }) => (
  <span className="hz cn">
    {(typeof s === 'string' ? toks(s) : s).map((t, i) => (
      <span key={i} className="tok">
        <span className="rb" style={st(t.c)}>
          <ruby>
            {t.z}
            <rt style={{ color: 'inherit' }}>{t.y}</rt>
          </ruby>
        </span>
        {t.e}
      </span>
    ))}
  </span>
)
const De = ({ s }: { s: string }) => (
  <>
    {rich(s).map((x, i) =>
      typeof x === 'string' ? (
        x
      ) : (
        <span key={i} className="rd" style={st(x[0])}>
          {x[1]}
        </span>
      ),
    )}
  </>
)

/** Chinesischer und deutscher Satz mit Verbindungslinien; die Lage der Kästen wird gemessen. */
function Bridge({
  cn,
  labels,
  de,
  links,
}: {
  cn: string
  labels: string[]
  de: [string, Role][]
  links: [number, number][]
}) {
  const box = useRef<HTMLDivElement>(null),
    T = useMemo(() => toks(cn), [cn]),
    [p, setP] = useState<{ d: string; c: Role }[]>([]),
    [w, setW] = useState(0)
  useLayoutEffect(() => {
    const el = box.current!
    const draw = () => {
      const b = el.getBoundingClientRect(),
        mid = (s: string, i: number) => {
          const r = el.querySelectorAll(s)[i].getBoundingClientRect()
          return r.left - b.left + r.width / 2
        }
      setW(b.width)
      setP(
        links.map(([x, y]) => {
          const u = mid('.c', x),
            v = mid('.g', y)
          return { d: `M${u} 3C${u} 30 ${v} 26 ${v} 53`, c: T[x].c }
        }),
      )
    }
    draw()
    const ro = new ResizeObserver(draw)
    ro.observe(el)
    void document.fonts?.ready.then(draw)
    return () => ro.disconnect()
  }, [cn]) // eslint-disable-line
  return (
    <div className="bridge" ref={box}>
      <div className="line">
        {T.map((t, i) => (
          <span key={i} className="c" style={st(t.c)}>
            <small>{t.y}</small>
            <span className="hz">{t.z}</span>
            <small>{labels[i]}</small>
          </span>
        ))}
      </div>
      <svg aria-hidden="true" width={w} height="56">
        {p.map((q, i) => (
          <path
            key={i}
            d={q.d}
            fill="none"
            stroke={`var(--${q.c})`}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        ))}
      </svg>
      <div className="line">
        {de.map(([t, c], i) => (
          <span key={i} className="g" style={st(c)}>
            {t}
          </span>
        ))}
      </div>
    </div>
  )
}
const Mark = ({ ok, s }: { ok: boolean; s: string }) => (
  <div className="row" style={{ gap: 8 }}>
    <span className={ok ? 'okc' : 'err'} role="img" aria-label={ok ? 'richtig' : 'falsch'}>
      <I d={ok ? 'M4 12.500l5 5L20 6.500' : D.close} s={20} />
    </span>
    <Cn s={s} />
  </div>
)

export function Build({ g, onDone, big }: { g: string; onDone?: (ok: boolean) => void; big?: boolean }) {
  const l = LESSONS.find((x) => x.id === g)!,
    [qi0, setQi] = useKept('quiz', () => Math.floor(Date.now() / DAY) % l.quiz.length, g),
    qi = qi0 % l.quiz.length,
    q = l.quiz[qi],
    id = `${g}:${qi0}`,
    W = useMemo(() => toks(q.q), [q]),
    // c: gelegte Wörter, res: Ergebnis, sent: Die erste Prüfung ist gezählt.
    [{ c, res, sent }, set] = useKept<{ c: number[]; res: null | boolean; sent: boolean }>(
      'build',
      { c: [], res: null, sent: false },
      id,
    ),
    clock = useClock('buildms', id)
  const order = useMemo(
      () => W.map((_, i) => i).sort((a, b) => ((a * 7 + 3) % 11) - ((b * 7 + 3) % 11)),
      [W],
    ),
    full = c.length === W.length
  const check = () => {
    const ok =
      [W.map((_, i) => i).join(''), ...(q.alts ?? [])].includes(c.join('')) ||
      c.map((i) => W[i].z).join('') === W.map((t) => t.z).join('')
    if (!sent) void log([{ k: 'gram', g, ok, ms: clock() }])
    set({ c, res: ok, sent: true })
    if (ok) say(c.map((i) => W[i].z).join(''))
  }
  const Chip = ({ i, on }: { i: number; on: boolean }) => (
    <button
      className="chip"
      style={on && res ? st(W[i].c) : undefined}
      onClick={() => {
        if (res) return
        set({ c: on ? c.filter((x) => x !== i) : [...c, i], res: null, sent })
      }}
    >
      <small>{W[i].y}</small>
      <span className="hz">{W[i].z}</span>
    </button>
  )
  return (
    <section className="card">
      <div>
        <h2>{big ? l.title : 'Bau den Satz'}</h2>
        <p className="mu">{q.de}</p>
      </div>
      <div className="chips slot">
        {c.map((i) => (
          <Chip key={i} i={i} on />
        ))}
      </div>
      <div className="chips">
        {order
          .filter((i) => !c.includes(i))
          .map((i) => (
            <Chip key={i} i={i} on={false} />
          ))}
      </div>
      {res !== null && (
        <p role="status" className={res ? 'okc' : 'err'} style={{ fontWeight: 600 }}>
          {res ? 'Richtig' : 'Noch nicht. Tippe ein Wort an, um es zurückzulegen.'}
        </p>
      )}
      {!res && (
        <button className="main" disabled={!full || res === false} onClick={check}>
          Prüfen
        </button>
      )}
      {res === false && (
        <button
          className="sec"
          onClick={() => {
            set({ c: W.map((_, i) => i), res: true, sent })
          }}
        >
          Lösung zeigen
        </button>
      )}
      {res &&
        (onDone ? (
          <button className="main" onClick={() => onDone(true)}>
            Weiter
          </button>
        ) : (
          <button className="sec" onClick={() => setQi(qi0 + 1)}>
            Nächster Satz
          </button>
        ))}
    </section>
  )
}

export function LessonBody({ g, onDone }: { g: string; onDone?: () => void }) {
  const a = useApp(),
    l = LESSONS.find((x) => x.id === g)!,
    [more, setMore] = useState<{ t: Tk[]; de: string }[]>([]),
    [msg, setMsg] = useState('')
  const load = async () => {
    setMsg('Neue Beispiele werden geschrieben …')
    try {
      const r = await moreExamples(l.title, l.rule, a.d, a.st)
      setMore(
        r.ex.map((e) => ({
          t: e.t.map(([z, y, c]) => ({
            ...toks(`${z.replace(/[\s=]/g, '') || '·'}=${y.trim().replace(/[\s=]+/g, '_')}=${c}`)[0],
          })),
          de: e.de,
        })),
      )
      setMsg('')
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Nicht verfügbar')
    }
  }
  return (
    <>
      <p style={{ fontSize: 17 }}>{l.lead}</p>
      {parts(l).map((p) => (
        <Bridge key={p.cn} {...p} />
      ))}
      <section className="stack">
        <h2>Die Regel</h2>
        <p className="rich">
          <De s={l.rule} />
        </p>
      </section>
      <section className="card">
        <h2>Das kennst du aus dem Deutschen</h2>
        {l.ana.map((s) => (
          <p key={s} className="rich">
            <De s={s} />
          </p>
        ))}
      </section>
      <section className="stack">
        <h2>Hier endet der Vergleich</h2>
        <p className="rich">
          <De s={l.limit} />
        </p>
        <Mark ok={false} s={l.bad} />
        <Mark ok s={l.good} />
        <p className="sm mu">{l.why}</p>
      </section>
      <section className="stack">
        <h2>Beispiele</h2>
        {[...l.exs.map(([t, d]) => ({ t: toks(t), de: d })), ...more].map((e, i) => (
          <div key={i}>
            <Cn s={e.t} />
            <div className="rich">
              <De s={e.de} />
            </div>
          </div>
        ))}
        {!more.length && (
          <button className="sec" disabled={msg.endsWith('…')} onClick={() => void load()}>
            Neue Beispiele von der KI
          </button>
        )}
        {msg && (
          <p className="sm mu" role="status">
            {msg}
          </p>
        )}
        {more.length > 0 && (
          <p className="sm mu">Die letzten Beispiele hat die KI gerade geschrieben. Sie sind ungeprüft.</p>
        )}
      </section>
      <Build g={g} onDone={onDone} />
    </>
  )
}
/** Lange Sätze am Komma teilen, damit jede Hälfte aufs Handy passt. */
export function parts(l: { cn: string; labels: string[]; de: [string, Role][]; links: [number, number][] }) {
  const w = l.cn.split(' '),
    k = w.findIndex((x) => /，/.test(x)) + 1
  if (!k || k === w.length) return [l]
  const m = Math.max(-1, ...l.links.filter(([a]) => a < k).map(([, b]) => b)) + 1
  if (!m || m === l.de.length || l.links.some(([a, b]) => a >= k && b < m)) return [l]
  return [
    {
      cn: w.slice(0, k).join(' '),
      labels: l.labels.slice(0, k),
      de: l.de.slice(0, m),
      links: l.links.filter(([a]) => a < k),
    },
    {
      cn: w.slice(k).join(' '),
      labels: l.labels.slice(k),
      de: l.de.slice(m),
      links: l.links.filter(([a]) => a >= k).map(([a, b]) => [a - k, b - m] as [number, number]),
    },
  ]
}
const topicOf = (g: string) => TOPICS.find((t) => t.ids.includes(g))!
export function LessonView({ g, from, go }: { g: string; from: View; go: Go }) {
  const t = topicOf(g),
    i = t.ids.indexOf(g),
    nx = LESSONS.find((l) => l.id === t.ids[i + 1]),
    l = LESSONS.find((x) => x.id === g)!
  return (
    <main className="col">
      <Head t={l.title} sub={`${t.title}, ${i + 1} von ${t.ids.length}`} back={() => go(from)} />
      <LessonBody key={g} g={g} />
      <Report key={`r${g}`} z={`Grammatik: ${l.title}`} />
      {nx && (
        <button
          className="item"
          onClick={() => {
            go({ v: 'lesson', g: nx.id, from })
            scrollTo(0, 0)
          }}
        >
          <span className="grow">
            <span className="sm mu" style={{ display: 'block' }}>
              Nächste Lektion
            </span>
            <b style={{ fontWeight: 600 }}>{nx.title}</b>
          </span>
          <I d="M9 5l7 7-7 7" />
        </button>
      )}
    </main>
  )
}

/** Fällige Wiederholung und nächste neue Lektion: erst die Stufe, darin was in den gelesenen Texten vorkam. */
export function useSuggest() {
  const a = useApp()
  return useMemo(() => {
    const T = allTexts(a.st.texts),
      body = [...new Set(a.st.reads.slice(-5).map((r) => r.x))]
        .map((x) => T.find((t) => t.x === x)?.body ?? '')
        .join('\n')
    const cnt = new Map(LESSONS.map((l) => [l.id, body.match(new RegExp(l.find.source, 'g'))?.length ?? 0])),
      order = [...LESSONS]
        .sort((x, y) => x.st - y.st || (cnt.get(y.id) ?? 0) - (cnt.get(x.id) ?? 0))
        .map((l) => l.id)
    return { due: gramDue(a.st, order, Date.now()), next: order.find((x) => !a.st.gram.has(x)), cnt }
  }, [a.evs])
}
function useState3() {
  const a = useApp(),
    now = Date.now()
  return (id: string) => {
    const c = a.st.gram.get(id)
    return !c ? 'neu' : !c.ok ? 'noch einmal' : +c.due <= now ? 'fällig' : 'sitzt'
  }
}
function List({ ls, go, from }: { ls: Lesson[]; go: Go; from: View }) {
  const state = useState3()
  return (
    <div className="list2">
      {ls.map((l) => {
        const s = state(l.id)
        return (
          <button key={l.id} className="item les" onClick={() => go({ v: 'lesson', g: l.id, from })}>
            <span className="between">
              <b>{l.title}</b>
              <span className={`sm ${s === 'sitzt' ? 'okc' : s === 'neu' ? 'mu' : 'lc'}`}>{s}</span>
            </span>
            <span className="sm mu">{l.lead}</span>
            <Cn s={l.cn} />
          </button>
        )
      })}
    </div>
  )
}
export function TopicView({ t: id, go }: { t: string; go: Go }) {
  const t = TOPICS.find((x) => x.id === id)!,
    ls = t.ids.map((g) => LESSONS.find((l) => l.id === g)!)
  return (
    <main className="col wide">
      <Head t={t.title} sub={t.sub} back={() => go({ v: 'gram' })} />
      {([1, 2, 3] as const).map((s) => {
        const q = ls.filter((l) => l.st === s)
        return (
          q.length > 0 && (
            <section key={s}>
              <h2>{STAGES[s]}</h2>
              <List ls={q} go={go} from={{ v: 'topic', t: id }} />
            </section>
          )
        )
      })}
    </main>
  )
}
export function GramView({ go }: { go: Go }) {
  const s = useSuggest(),
    state = useState3(),
    [f, setF] = useState(''),
    nx = s.next && LESSONS.find((l) => l.id === s.next),
    n = nx ? (s.cnt.get(nx.id) ?? 0) : 0,
    q = f.trim().toLowerCase()
  const hit = q
      ? LESSONS.filter((l) =>
          `${l.title} ${l.lead} ${topicOf(l.id).title} ${[l.cn, ...l.exs.map((e) => e[0])]
            .map((x) =>
              toks(x)
                .map((t) => t.z)
                .join(''),
            )
            .join(' ')}`
            .toLowerCase()
            .includes(q),
        )
      : [],
    ok = LESSONS.filter((l) => state(l.id) === 'sitzt').length
  return (
    <main className="col wide">
      <Head t="Grammatik" sub={`${LESSONS.length} Lektionen in ${TOPICS.length} Themen, ${ok} sitzen`} />
      <label className="row field" style={{ background: 'var(--s2)', border: 0 }}>
        <span className="mu">
          <I d={D.find} s={20} />
        </span>
        <input
          className="grow"
          id="gsearch"
          aria-label="Grammatik suchen"
          placeholder="Suchen, z. B. 把 oder Vergleich"
          value={f}
          onChange={(e) => setF(e.target.value)}
          style={{ background: 'none', border: 0, outline: 0, minWidth: 0 }}
        />
      </label>
      {q ? (
        hit.length ? (
          <List ls={hit} go={go} from={{ v: 'gram' }} />
        ) : (
          <p className="mu">Nichts gefunden. Versuche ein einzelnes Zeichen.</p>
        )
      ) : (
        <>
          {nx && (
            <section className="card">
              <span className="sm lc" style={{ fontWeight: 500 }}>
                {n > 1 ? `Kam in deinen Texten ${n}-mal vor` : 'Als Nächstes'}
              </span>
              <h2 style={{ fontSize: 20 }}>{nx.title}</h2>
              <p className="mu">{nx.lead}</p>
              <Cn s={nx.cn} />
              <button className="main" onClick={() => go({ v: 'lesson', g: nx.id, from: { v: 'gram' } })}>
                In 5 Minuten lernen
              </button>
            </section>
          )}
          <section className="stack">
            <h2>Themen</h2>
            <div className="topics">
              {TOPICS.map((t) => {
                const k = t.ids.filter((g) => state(g) === 'sitzt').length,
                  due = t.ids.some((g) => ['fällig', 'noch einmal'].includes(state(g)))
                return (
                  <button key={t.id} onClick={() => go({ v: 'topic', t: t.id })}>
                    <b>{t.title}</b>
                    <span className="sm mu">{t.sub}</span>
                    <span className="sm mono" style={{ marginTop: 'auto' }}>
                      {k} / {t.ids.length}
                      {due && <span className="lc"> · fällig</span>}
                    </span>
                    <div className="bar" style={{ height: 5 }}>
                      <i style={{ width: `${(k / t.ids.length) * 100}%` }} />
                    </div>
                  </button>
                )
              })}
            </div>
          </section>
          <section className="stack">
            <h2>Farben</h2>
            <p className="sm mu">Jede Rolle im Satz hat immer dieselbe Farbe.</p>
            <div className="roles">
              {(Object.keys(ROLES) as Role[])
                .filter((r) => r !== 'no')
                .map((r) => (
                  <span key={r} style={st(r)}>
                    {ROLES[r]}
                  </span>
                ))}
            </div>
          </section>
        </>
      )}
    </main>
  )
}
