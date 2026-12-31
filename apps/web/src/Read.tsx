import { useEffect, useMemo, useRef, useState } from 'react'
import { explain, fromUrl, story } from './ai'
import { joinPy, type Dict, type TextX } from './core'
import { LESSONS, WORD } from './lessons'
import { say, stop, useSpeech } from './speech'
import { loadLex, log, saveSet, useApp, type NewEv } from './store'
import { STORIES } from './stories'
import {
  candidates,
  cover,
  look,
  readingTokens,
  segment,
  sentenceAt,
  sentences,
  status,
  type Cand,
  type Lex,
} from './text'
import { D, Head, I, mean, Ruby, Say, Seg, type Go, type View } from './ui'

let ready: Lex | null = null,
  lines: Map<string, [string, string]> | null = null
/** Kurzer Beispielsatz aus den Geschichten, in dem das Wort wirklich als Wort vorkommt. */
export function storyLine(z: string, d: Dict) {
  if (!lines) {
    lines = new Map()
    for (const s of STORIES)
      s.zh.forEach((l, i) => {
        if (l.length <= 26)
          for (const t of segment(l, d, ready))
            if (t.w && (!lines!.has(t.t) || l.length < lines!.get(t.t)![0].length))
              lines!.set(t.t, [l, s.de[i]])
      })
  }
  return lines.get(z)
}
export function useLex() {
  const [lex, set] = useState<Lex | null>(ready),
    [err, setErr] = useState('')
  useEffect(() => {
    let on = true
    loadLex().then(
      (l) => {
        ready = l
        if (on) set(l)
      },
      () =>
        on && setErr('Das große Wörterbuch ist gerade nicht erreichbar. HSK-Wörter funktionieren trotzdem.'),
    )
    return () => {
      on = false
    }
  }, [])
  return { lex, err }
}
type Item = {
  x: string
  title: string
  sub: string
  body: string
  de?: string
  src: TextX['src'] | 'app'
  u?: string
}
export const allTexts = (texts: Map<string, TextX>): Item[] => [
  ...[...texts.values()]
    .sort((a, b) => b.t - a.t)
    .map((t) => {
      const [zh, ...r] = t.title.split(' | ')
      return { x: t.x, title: zh, sub: r.join(' | '), body: t.body, de: t.de, src: t.src, u: t.u }
    }),
  ...STORIES.map((s) => ({
    x: s.id,
    title: s.title,
    sub: s.titleDe,
    body: s.zh.join('\n'),
    de: s.de.join('\n'),
    src: 'app' as const,
  })),
]
const SRC = { ai: 'KI-Text', own: 'Eigener Text', web: 'Webseite', app: 'Geschichte' }

export function ReadTitle({ text, lex }: { text: string; lex: Lex | null }) {
  const a = useApp()
  const toks = readingTokens(text, a.d, lex).map(([z, py]): [string, string] => [
    z,
    a.set.pin === 'all' || (a.set.pin === 'new' && status(a.st, z) !== 'known') ? py : '',
  ])
  return <Ruby className="hz" toks={toks} />
}

export function ReadView({ go }: { go: Go }) {
  const a = useApp(),
    { lex, err } = useLex(),
    [mode, setMode] = useState<'' | 'ai' | 'paste'>(''),
    [theme, setTheme] = useState(''),
    [val, setVal] = useState(''),
    [title, setTitle] = useState(''),
    [busy, setBusy] = useState(''),
    [bad, setBad] = useState('')
  const list = useMemo(() => allTexts(a.st.texts), [a.st.texts, a.evs]),
    done = useMemo(() => new Set(a.st.reads.map((r) => r.x)), [a.st])
  const rows = useMemo(
    () => list.map((t) => ({ t, c: cover(segment(t.body, a.d, lex, a.st.split), a.st) })),
    [list, lex, a.st],
  )
  const save = async (e: { title: string; body: string; src: TextX['src']; de?: string; u?: string }) => {
    const x = `t${Date.now().toString(36)}`
    await log([{ k: 'text', x, ...e }])
    go({ v: 'text', x, from: { v: 'read' } })
  }
  const run = async (f: () => Promise<void>) => {
    setBad('')
    try {
      await f()
    } catch (e) {
      setBad(e instanceof Error ? e.message : 'Das hat nicht geklappt')
    }
    setBusy('')
  }
  const write = () =>
    run(async () => {
      setBusy('Text wird geschrieben …')
      const s = await story(a.d, a.st, lex, {
        theme: theme.trim() || undefined,
        onTry: (n) => n > 1 && setBusy(`Zu viele neue Wörter, ${n}. Versuch …`),
      })
      await save({
        title: s.titleDe ? `${s.title} | ${s.titleDe}` : s.title,
        body: s.zh.join('\n'),
        de: s.de.length ? s.de.join('\n') : undefined,
        src: 'ai',
      })
    })
  const isUrl = /^https?:\/\/\S+$/.test(val.trim())
  const paste = () =>
    run(async () => {
      if (isUrl) {
        setBusy('Seite wird geladen …')
        const p = await fromUrl(val.trim())
        return save({ title: p.title, body: p.body, src: 'web', u: p.url })
      }
      const body = sentences(val).join('\n').slice(0, 6000)
      if (!/[\u4e00-\u9fff]/.test(body)) throw new Error('Im Text sind keine chinesischen Zeichen.')
      await save({
        title:
          title.trim() ||
          sentences(body)[0]
            .slice(0, 14)
            .replace(/[，。！？；：、,.!?]+$/, ''),
        body,
        src: 'own',
      })
    })
  return (
    <main className="col">
      <Head
        t="Lesen"
        sub={a.st.reads.length ? `${a.st.reads.length} Texte gelesen` : 'Texte passend zu deinem Wortschatz'}
      />
      <div className="row">
        <button
          className="sec grow"
          aria-expanded={mode === 'ai'}
          onClick={() => setMode(mode === 'ai' ? '' : 'ai')}
        >
          KI-Text schreiben
        </button>
        <button
          className="sec grow"
          aria-expanded={mode === 'paste'}
          onClick={() => setMode(mode === 'paste' ? '' : 'paste')}
        >
          Text einfügen
        </button>
      </div>
      {mode === 'ai' && (
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault()
            void write()
          }}
        >
          <label className="stack sm mu" style={{ gap: 6 }}>
            Worum soll es gehen? (freiwillig)
            <input
              id="theme"
              className="field"
              style={{ color: 'var(--tx)' }}
              maxLength={80}
              placeholder="z. B. Ausflug in den Zoo"
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
            />
          </label>
          <p className="sm mu">Mit höchstens drei neuen Wörtern und deinen Problemzeichen.</p>
          <button className="main" disabled={!!busy || !lex}>
            {busy || (lex ? 'Text schreiben' : 'Wörterbuch lädt …')}
          </button>
        </form>
      )}
      {mode === 'paste' && (
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault()
            void paste()
          }}
        >
          <label className="stack sm mu" style={{ gap: 6 }}>
            Chinesischer Text oder Link
            <textarea
              id="paste"
              className="field hz"
              style={{ color: 'var(--tx)', minHeight: 130, padding: 12, resize: 'vertical' }}
              value={val}
              onChange={(e) => setVal(e.target.value)}
            />
          </label>
          {!isUrl && (
            <input
              id="ptitle"
              className="field"
              aria-label="Titel"
              placeholder="Titel (freiwillig)"
              maxLength={60}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          )}
          <button className="main" disabled={!!busy || !val.trim()}>
            {busy || (isUrl ? 'Seite laden' : 'Text lesen')}
          </button>
        </form>
      )}
      {bad && (
        <p className="err sm" role="alert">
          {bad}
        </p>
      )}
      {err && <p className="mu sm">{err}</p>}
      <button className="note" style={{ textAlign: 'left' }} onClick={() => go({ v: 'family' })}>
        Familienwörter aus Chats oder Aufnahmen übernehmen
      </button>
      <div>
        {rows.map(({ t, c }) => (
          <button key={t.x} className="item" onClick={() => go({ v: 'text', x: t.x, from: { v: 'read' } })}>
            <span className="grow">
              <span style={{ fontSize: 20 }}>
                <ReadTitle text={t.title} lex={lex} />
              </span>
              <span className="sm mu" style={{ display: 'block' }}>
                {t.sub ? `${t.sub}, ` : ''}
                {SRC[t.src]}
                {done.has(t.x) ? ', gelesen' : ''}
              </span>
            </span>
            <span className="sm" style={{ textAlign: 'right' }}>
              <span className="mono">{Math.round(c.sure * 100)} %</span>
              <span className="mu" style={{ display: 'block' }}>
                {c.fresh.length} neu
              </span>
            </span>
          </button>
        ))}
      </div>
    </main>
  )
}

/** Der eigentliche Lesetext, auch in der Lerneinheit benutzt. */
export function Reader({
  x,
  onDone,
  go,
  from,
  doneLabel = 'Fertig gelesen',
}: {
  x: string
  onDone: () => void
  go?: Go
  from?: View
  doneLabel?: string
}) {
  const a = useApp(),
    { lex, err } = useLex(),
    t = allTexts(a.st.texts).find((q) => q.x === x),
    [sel, setSel] = useState<{ z: string; i: number } | null>(null),
    [open, setOpen] = useState<Set<number>>(new Set()),
    [ex, setEx] = useState<Record<string, string>>({}),
    box = useRef<HTMLDivElement>(null)
  const lines = useMemo(
      () => (t ? sentences(t.body).map((s) => segment(s, a.d, lex, a.st.split)) : []),
      [t?.body, lex, a.st.split.size],
    ),
    de = t?.de?.split('\n') ?? [],
    flat = lines.flatMap((l) => [...l, { t: '\n', w: false }])
  const c = cover(flat, a.st),
    playing = useSpeech().speaking === (t?.body ?? null)
  useEffect(() => stop, [])
  if (!t) return <p className="mu">Dieser Text wurde gelöscht.</p>
  const info = sel ? look(sel.z, a.d, lex) : null,
    stt = sel ? status(a.st, sel.z) : 'new',
    own = info && info.lv === 0 && !a.d.byZ.has(info.z) ? { py: info.py, de: info.de } : {}
  const tip = sel && WORD[sel.z],
    les = tip && LESSONS.find((l) => l.id === tip)
  const act = (e: NewEv) => void log([e]),
    sent = sel ? sentenceAt(flat, sel.i) : ''
  const tell = async () => {
    const s = sent
    setEx((q) => ({ ...q, [s]: 'Wird erklärt …' }))
    try {
      const r = await explain(s)
      setEx((q) => ({
        ...q,
        [s]: [r.de, r.wort && `Wörtlich: ${r.wort}`, r.tipp].filter(Boolean).join('\n'),
      }))
    } catch (e) {
      setEx((q) => ({ ...q, [s]: e instanceof Error ? e.message : 'Nicht verfügbar' }))
    }
  }
  let n = 0
  return (
    <>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div className="grow">
          <h1 style={{ fontSize: 25 }}>
            <ReadTitle text={t.title} lex={lex} />
          </h1>
          {t.sub && <div className="sm mu">{t.sub}</div>}
          {t.u && /^https?:/.test(t.u) && (
            <a className="sm lc" href={t.u} target="_blank" rel="noreferrer">
              Zur Webseite
            </a>
          )}
        </div>
        <button
          className="ico lc"
          aria-label={playing ? 'Vorlesen anhalten' : 'Text vorlesen'}
          onClick={() => (playing ? stop() : say(t.body))}
        >
          <I d={playing ? D.stop : D.say} />
        </button>
      </div>
      <div className="row sm mu" style={{ flexWrap: 'wrap' }}>
        <span className="mono" style={{ color: 'var(--tx)' }}>
          {Math.round(c.sure * 100)} % bekannt
        </span>
        <span className="row" style={{ gap: 6 }}>
          <i className="k-l" />
          lerne ich
        </span>
        <span className="row" style={{ gap: 6 }}>
          <i className="k-n" />
          neu
        </span>
      </div>
      <Seg
        v={a.set.pin}
        set={(pin) => void saveSet({ pin })}
        o={[
          ['all', 'Pinyin'],
          ['new', 'Nur neue'],
          ['off', 'Aus'],
        ]}
      />
      {err && <p className="sm mu">{err}</p>}
      <div className="stack read hz" ref={box} lang="zh-CN" style={{ paddingBottom: sel ? 250 : 0 }}>
        {lines.map((l, li) => (
          <div key={li}>
            <p className={a.set.pin === 'off' ? 'np' : ''}>
              {l.map((k, i) => {
                const id = n + i
                if (!k.w) return <span key={i}>{k.t}</span>
                const s = status(a.st, k.t),
                  py = a.set.pin === 'all' || (a.set.pin === 'new' && s !== 'known')
                return (
                  <button
                    key={i}
                    className={`w ${s} ${sel?.i === id ? 'on' : ''}`}
                    onClick={() => setSel(sel?.i === id ? null : { z: k.t, i: id })}
                  >
                    <ruby>
                      {k.t}
                      {py && <rt>{joinPy(look(k.t, a.d, lex).py)}</rt>}
                    </ruby>
                  </button>
                )
              })}
              {void (n += l.length + 1)}
            </p>
            {de[li] &&
              (open.has(li) ? (
                <p className="tr">{de[li]}</p>
              ) : (
                <button className="tr lc" onClick={() => setOpen(new Set([...open, li]))}>
                  Übersetzung
                </button>
              ))}
          </div>
        ))}
      </div>
      <button
        className="main"
        onClick={() => {
          void log([{ k: 'read', x, kn: c.sure, n: c.n }])
          onDone()
        }}
      >
        {doneLabel}
      </button>
      {sel && info && (
        <section className="sheet" aria-live="polite">
          <div className="row">
            <span className="hz" style={{ fontSize: 38, lineHeight: 1.2 }}>
              {info.z}
            </span>
            <span className="grow">
              <b style={{ fontWeight: 500, fontSize: 17 }}>{joinPy(info.py)}</b>
              <span className="sm mu" style={{ display: 'block' }}>
                {(a.set.en ? info.en : info.de) || 'Nicht im Wörterbuch'}
              </span>
            </span>
            <Say t={info.z} />
            <button className="ico" aria-label="Schließen" onClick={() => setSel(null)}>
              <I d={D.close} s={20} />
            </button>
          </div>
          <div className="row">
            <button
              className="main grow"
              style={{ minHeight: 46 }}
              disabled={stt === 'learn'}
              onClick={() =>
                act({
                  k: 'add',
                  z: info.z,
                  fam: false,
                  s: sent,
                  ...(t.u ? { u: t.u.slice(0, 500) } : {}),
                  ...own,
                })
              }
            >
              {stt === 'learn' ? 'Wird gelernt' : stt === 'known' ? 'Wieder üben' : 'Lernen'}
            </button>
            <button
              className="sec grow"
              disabled={stt === 'known'}
              onClick={() => act({ k: 'know', z: info.z, ...own })}
            >
              {stt === 'known' ? 'Bekannt' : 'Kenne ich'}
            </button>
          </div>
          <div className="row links">
            {sent && (
              <button className="lc sm" onClick={() => void tell()}>
                Satz erklären
              </button>
            )}
            {info.z.length > 1 && (
              <button
                className="lc sm"
                onClick={() => {
                  act({ k: 'split', z: info.z })
                  setSel(null)
                }}
              >
                Falsch getrennt
              </button>
            )}
            {les && go && from && (
              <button className="lc sm" onClick={() => go({ v: 'lesson', g: les.id, from })}>
                Grammatik: {les.title}
              </button>
            )}
            {a.d.byZ.has(info.z) && go && from && (
              <button className="lc sm" onClick={() => go({ v: 'word', z: info.z, from })}>
                Mehr
              </button>
            )}
          </div>
          {ex[sent] && (
            <p className="sm" style={{ whiteSpace: 'pre-line' }}>
              {ex[sent]}
            </p>
          )}
        </section>
      )}
    </>
  )
}
export function TextView({ x, from, go }: { x: string; from: View; go: Go }) {
  const a = useApp(),
    t = a.st.texts.get(x),
    [ask, setAsk] = useState(false)
  return (
    <main className="col full">
      <header className="row">
        <button className="ico" style={{ marginLeft: -12 }} aria-label="Zurück" onClick={() => go(from)}>
          <I d={D.back} />
        </button>
        <span className="grow" />
        {t &&
          (ask ? (
            <>
              <button
                className="sec err"
                onClick={() => {
                  void log([{ k: 'del', x }])
                  go({ v: 'read' })
                }}
              >
                Löschen
              </button>
              <button className="sec" onClick={() => setAsk(false)}>
                Behalten
              </button>
            </>
          ) : (
            <button className="ico mu" aria-label="Text löschen" onClick={() => setAsk(true)}>
              <I d={D.trash} s={20} />
            </button>
          ))}
      </header>
      <Reader x={x} go={go} from={{ v: 'text', x, from }} onDone={() => go(from)} />
    </main>
  )
}

export function Family({ go }: { go: Go }) {
  const a = useApp(),
    { lex } = useLex(),
    [val, setVal] = useState(''),
    [list, setList] = useState<Cand[] | null>(null),
    [off, setOff] = useState<Set<string>>(new Set()),
    [bad, setBad] = useState(''),
    [ok, setOk] = useState(0)
  const scan = (raw: string) => {
    setBad('')
    setOk(0)
    let lines: { t: string; sure: boolean }[]
    try {
      const j = JSON.parse(raw)
      if (!Array.isArray(j.lines)) throw 0
      lines = j.lines.map((l: { text: string; sure?: boolean }) => ({
        t: String(l.text),
        sure: l.sure !== false,
      }))
    } catch {
      lines = raw.split(/\n+/).map((t) => ({ t, sure: true }))
    }
    const c = candidates(lines.slice(0, 5000), a.d, a.st, lex)
      .filter((q) => q.z.length > 1 || a.d.byZ.has(q.z))
      .slice(0, 40)
    if (!c.length)
      setBad('Keine neuen Wörter gefunden. Entweder fehlen chinesische Zeichen, oder du kennst schon alles.')
    setOff(new Set(c.filter((q) => !q.sure).map((q) => q.z)))
    setList(c.length ? c : null)
  }
  const take = async () => {
    const p = list!.filter((c) => !off.has(c.z))
    await log(
      p.map((c) => {
        const i = look(c.z, a.d, lex)
        return {
          k: 'add' as const,
          z: c.z,
          fam: true,
          s: c.s,
          ...(a.d.byZ.has(c.z) ? {} : { py: i.py, de: i.de }),
        }
      }),
    )
    setOk(p.length)
    setList(null)
    setVal('')
  }
  return (
    <main className="col">
      <Head t="Familienwörter" back={() => go({ v: 'read' })} />
      <p>
        Füge einen Chat ein oder lade die Abschrift einer Aufnahme. Die App zählt die Wörter und schlägt vor,
        was du noch nicht kannst.
      </p>
      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault()
          scan(val)
        }}
      >
        <textarea
          id="chat"
          className="field hz"
          aria-label="Chat oder Abschrift"
          placeholder="Chat hier einfügen"
          style={{ minHeight: 130, padding: 12, resize: 'vertical' }}
          value={val}
          onChange={(e) => setVal(e.target.value)}
        />
        <div className="row">
          <button className="main grow" disabled={!val.trim() || !lex}>
            {lex ? 'Wörter suchen' : 'Wörterbuch lädt …'}
          </button>
          <label className="sec row" style={{ minHeight: 54, cursor: 'pointer' }}>
            Datei
            <input
              type="file"
              accept=".txt,.json,text/plain,application/json"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) scan(await f.text())
              }}
            />
          </label>
        </div>
      </form>
      <p className="sm mu">
        Der Chat bleibt auf deinem Gerät. Gespeichert werden nur die Wörter, die du auswählst, mit je einem
        Satz. Nimm Gespräche nur auf, wenn alle zugestimmt haben.
      </p>
      {bad && (
        <p className="sm" role="alert">
          {bad}
        </p>
      )}
      {ok > 0 && (
        <p className="okc" role="status">
          {ok} Wörter übernommen. Sie kommen in den nächsten Lerneinheiten zuerst dran.
        </p>
      )}
      {list && (
        <>
          <h2>{list.length} Vorschläge</h2>
          <div>
            {list.map((c) => {
              const i = look(c.z, a.d, lex),
                on = !off.has(c.z)
              return (
                <label key={c.z} className="item" style={{ cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() =>
                      setOff((o) => {
                        const n = new Set(o)
                        if (on) n.add(c.z)
                        else n.delete(c.z)
                        return n
                      })
                    }
                  />
                  <span className="hz" style={{ fontSize: 23, minWidth: 74 }}>
                    {c.z}
                  </span>
                  <span className="grow">
                    {joinPy(i.py)}
                    <span className="sm mu" style={{ display: 'block' }}>
                      {a.d.byZ.get(c.z) ? mean(a.d.byZ.get(c.z)!, a.set.en) : i.de}
                    </span>
                  </span>
                  <span className="sm mu">{c.sure ? `${c.n}-mal` : 'unsicher'}</span>
                </label>
              )
            })}
          </div>
          <button className="main" disabled={off.size >= list.length} onClick={() => void take()}>
            {list.length - off.size} Wörter übernehmen
          </button>
        </>
      )}
    </main>
  )
}
