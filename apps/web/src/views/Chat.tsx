// Chat-Geschichten: eine Nachricht nach der anderen, wie auf dem Handy
import { useEffect, useMemo, useRef, useState } from 'react'
import { chat, CHATS, gelesenAls, pinyin, zerlege, type Chat } from '../logic/chats'
import { lesungen, schau } from '../logic/comics'
import { cover, status, type Lex } from '../logic/text'
import { say, stop } from '../services/speech'
import { useKept, usePos } from '../services/spot'
import { log, saveSet, useApp } from '../services/store'
import { SatzSheet } from '../ui/SatzSheet'
import { closing, D, FindBtn, Head, I, Seg, type Go, type View } from '../ui/ui'
import { WordSheet } from '../ui/WordSheet'
import { useLex } from './Read'

const BLASE = 'M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5'
/** Karte über der Textliste: die erste ungelesene Geschichte */
export function ChatCard({ go }: { go: Go }) {
  const a = useApp(),
    gelesen = new Set(a.st.reads.map((r) => r.x)),
    c = CHATS.find((x) => !gelesen.has(gelesenAls(x.id))) ?? CHATS[0]
  return (
    <button className="card ccard" onClick={() => go({ v: 'chats' })}>
      <span className="chaticon">
        <I d={BLASE} s={40} />
      </span>
      <span className="grow">
        <span className="sm mu">Chat-Geschichten</span>
        <b className="hz" lang="zh-CN">
          {c.titel}
        </b>
        <span>{c.titelDe}</span>
        <span className="sm mu">HSK {c.hsk}</span>
      </span>
    </button>
  )
}
export function ChatsView({ go }: { go: Go }) {
  const a = useApp(),
    { lex } = useLex(),
    gelesen = new Set(a.st.reads.map((r) => r.x)),
    neu = useMemo(
      () =>
        CHATS.map(
          (c) =>
            cover(
              c.nachrichten.flatMap((n) => zerlege(n.zh, c, a.d, lex, a.st.split)),
              a.st,
            ).fresh.length,
        ),
      [a.d, a.st, lex],
    )
  return (
    <main className="col">
      <Head t="Chat-Geschichten" back={() => go({ v: 'read' })} />
      <div>
        {CHATS.map((c, i) => (
          <button
            key={c.id}
            className="item"
            onClick={() => go({ v: 'chat', c: c.id, from: { v: 'chats' } })}
          >
            <span className="grow">
              <span className="hz" lang="zh-CN" style={{ fontSize: 22 }}>
                {c.titel}
              </span>
              <span className="sm mu" style={{ display: 'block' }}>
                {c.titelDe} · HSK {c.hsk}
              </span>
              <span className="sm" style={{ display: 'block' }}>
                {c.text}
              </span>
            </span>
            <span className="sm" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
              {neu[i]} neu
              <span className={gelesen.has(gelesenAls(c.id)) ? 'okc' : 'mu'} style={{ display: 'block' }}>
                {gelesen.has(gelesenAls(c.id)) ? 'gelesen' : 'ungelesen'}
              </span>
            </span>
          </button>
        ))}
      </div>
    </main>
  )
}

type Wahl = { n: number; i?: number; z?: string }
export function ChatView({ c: id, from, go }: { c: string; from: View; go: Go }) {
  const a = useApp(),
    { lex, err } = useLex(),
    c = chat(id),
    [zahl, setZahl] = useKept('zahl', 1),
    [fertig, setFertig] = useKept('fertig', false),
    [tippt, setTippt] = useState(false),
    [sel, setSel] = useState<Wahl | null>(null),
    box = useRef<HTMLDivElement>(null),
    warte = useRef<ReturnType<typeof setTimeout>>(undefined),
    unten = useRef(false)
  useEffect(
    () => () => {
      stop()
      clearTimeout(warte.current)
    },
    [],
  )
  usePos(box, ':scope > .msg', lex)
  const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  // Neues steht unten, die Seite rückt nach.
  useEffect(() => {
    if (!unten.current) return
    scrollTo({ top: document.documentElement.scrollHeight, behavior: ruhig() ? 'auto' : 'smooth' })
  }, [zahl, tippt])
  // Liegt die angetippte Nachricht unter der Karte, rückt die Seite nach.
  useEffect(() => {
    if (!sel) return
    const k = document.querySelector('.sheet')?.getBoundingClientRect(),
      m = box.current?.children[sel.n]?.getBoundingClientRect()
    if (k && m && m.right > k.left && m.left < k.right && m.bottom + 12 > k.top)
      scrollBy({ top: m.bottom + 12 - k.top, behavior: ruhig() ? 'auto' : 'smooth' })
  }, [sel?.n])
  if (!c) return <p className="mu">Diese Geschichte gibt es nicht mehr.</p>
  const ende = zahl >= c.nachrichten.length,
    naechste = c.nachrichten[zahl]
  const zeig = () => {
    clearTimeout(warte.current)
    setTippt(false)
    setZahl((n) => Math.min(c.nachrichten.length, n + 1))
  }
  const weiter = () => {
    unten.current = true
    setSel(null)
    if (tippt || naechste.von === c.ich || ruhig()) return zeig()
    setTippt(true)
    warte.current = setTimeout(zeig, 800)
  }
  const co = cover(
      c.nachrichten.flatMap((n) => zerlege(n.zh, c, a.d, lex, a.st.split)),
      a.st,
    ),
    m = sel && c.nachrichten[sel.n],
    satz = m ? zerlege(m.zh, c, a.d, lex, a.st.split) : []
  return (
    <main
      className="col full chat"
      onKeyDown={(e) => e.key === 'Escape' && sel && setSel(null)}
      style={sel ? { paddingBottom: 300 } : undefined}
    >
      <header className="row">
        <button className="ico" style={{ marginLeft: -8 }} aria-label="Zurück" onClick={() => go(from)}>
          <I d={D.back} />
        </button>
        <div className="grow">
          <h1 className="hz" lang="zh-CN">
            {c.titel}
          </h1>
          <div className="sm mu">
            {c.titelDe} · HSK {c.hsk}
          </div>
        </div>
        <FindBtn />
      </header>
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
      <div className="msgs" ref={box} aria-live="polite">
        {c.nachrichten.slice(0, zahl).map((n, k) => (
          <Nachricht
            key={k}
            c={c}
            k={k}
            lex={lex}
            kopf={n.von !== c.ich && c.nachrichten[k - 1]?.von !== n.von}
            sel={sel}
            pick={(w) => setSel(sel && sel.n === w.n && sel.i === w.i ? null : w)}
          />
        ))}
        {tippt && (
          <p className="sm mu tippt">
            <span className="hz">{naechste.von}</span> schreibt …
          </p>
        )}
      </div>
      {ende ? (
        <button
          className={fertig ? 'sec' : 'main'}
          disabled={fertig}
          onClick={() => {
            void log([{ k: 'read', x: gelesenAls(c.id), kn: co.sure, n: co.n }])
            setFertig(true)
          }}
        >
          {fertig ? 'Gelesen' : 'Fertig gelesen'}
        </button>
      ) : (
        <button className="main" onClick={weiter}>
          Nächste Nachricht
        </button>
      )}
      {m && sel.z && (
        <WordSheet
          z={sel.z}
          lex={lex}
          de={c.gloss[sel.z] && schau(sel.z, c, a.d, lex).de}
          s={m.zh}
          close={() => setSel(null)}
        >
          {a.d.byZ.has(sel.z) && (
            <div className="row links">
              <button
                className="lc sm"
                onClick={() => go({ v: 'word', z: sel.z!, from: { v: 'chat', c: id, from } })}
              >
                Mehr
              </button>
            </div>
          )}
        </WordSheet>
      )}
      {m && !sel.z && (
        <SatzSheet
          zh={m.zh}
          py={pinyin(satz, c, a.d, lex)}
          de={m.de}
          tipp={m.hinweis}
          say={() => say(m.zh)}
          close={() => setSel(null)}
        />
      )}
    </main>
  )
}

function Nachricht({
  c,
  k,
  lex,
  kopf,
  sel,
  pick,
}: {
  c: Chat
  k: number
  lex: Lex | null
  kopf: boolean
  sel: Wahl | null
  pick: (w: Wahl) => void
}) {
  const a = useApp(),
    n = c.nachrichten[k],
    toks = zerlege(n.zh, c, a.d, lex, a.st.split),
    py = lesungen(toks, a.d, lex),
    pin = a.set.pin,
    hier = sel?.n === k,
    vor = (i: number) => (toks[i + 1] && !toks[i + 1].w ? closing(toks[i + 1].t) : '')
  return (
    <div className={`msg${n.von === c.ich ? ' ich' : ''}`}>
      {kopf && <span className="sm mu hz">{n.von}</span>}
      <div className="row">
        <p className={`read hz${pin === 'off' ? ' np' : ''}`} lang="zh-CN">
          {toks.map(({ t, w }, i) => {
            if (c.personen[t])
              return (
                <span className="nb" key={i}>
                  <ruby>
                    {t}
                    {pin === 'all' && <rt>{c.personen[t]}</rt>}
                  </ruby>
                  {vor(i)}
                </span>
              )
            if (!w) return <span key={i}>{i ? t.slice(closing(t).length) : t}</span>
            const s = status(a.st, t)
            return (
              <span className="nb" key={i}>
                <button
                  className={`w ${s} ${hier && sel.i === i ? 'on' : ''}`}
                  onClick={() => pick({ n: k, i, z: t })}
                >
                  <ruby>
                    {t}
                    {(pin === 'all' || (pin === 'new' && s !== 'known')) && <rt>{py[i]}</rt>}
                  </ruby>
                </button>
                {vor(i)}
              </span>
            )
          })}
        </p>
        {toks.some((x) => x.w) && (
          <button
            className="de"
            aria-label={`Nachricht übersetzen: ${n.zh}`}
            aria-pressed={hier && !sel.z}
            onClick={() => pick({ n: k })}
          >
            DE
          </button>
        )}
      </div>
    </div>
  )
}
