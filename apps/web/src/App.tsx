import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { story } from './ai'
import { accent, COLORS, ink, isHex } from './color'
import { align, charRecall, DAY, dayOf, f, forecast, joinPy, level, plain, problems, queue, recall, strip, type Err, type Fc, type Lvl, type Sent, type Word } from './core'
import parts from './data/parts.json'
import { DEMO, exportCsv, exportJson, exportLegacy, importJson, loadSample, log, logout, previewSet, reset, saveSet, say, sync, useApp, type NewEv } from './store'
import { Calib, date, Forget, Hist, LevelChart } from './charts'
import { Build, GramView, LessonBody, LessonView, TopicView, useSuggest } from './Gram'
import { allTexts, Family, Reader, ReadTitle, ReadView, storyLine, TextView, useLex } from './Read'
import { cover, readingTokens, segment } from './text'
import { D, de, ERR, Head, I, lvl, mean, Ruby, Say, Seg, type View } from './ui'

export function App() {
  const a = useApp(), [view, setView] = useState<View>({ v: 'home' })
  const theme = !a.ready || a.set.theme === 'dark' ? 'dark' : a.set.theme === 'light' ? 'light' : matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
  useEffect(() => { document.body.className = theme; document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'dark' ? '#11171B' : '#F3F6F6') }, [theme])
  const col = a.ready && isHex(a.set.btn) ? a.set.btn : '#F2B84B', vars = useMemo(() => ({ '--btn': col, '--btnT': ink(col), '--acc': accent(col, theme === 'dark') }) as CSSProperties, [col, theme])
  const go = (v: View) => { setView(v); scrollTo(0, 0) }
  if (!a.ready) return <div className="app"><div className="col">{a.authError ? <><h1>Anmeldung</h1><p>{a.authError}</p><a className="lc" href="/login">Mit Microsoft anmelden</a></> : <p className="mu">Wörterbuch wird geladen …</p>}</div></div>
  const full = view.v === 'learn' || view.v === 'place' || view.v === 'text', tab = view.v === 'word' ? 'dict' : view.v === 'lesson' || view.v === 'topic' ? 'gram' : view.v === 'family' ? 'read' : view.v
  return <div className={`app ${theme}`} style={vars}>
    {view.v === 'home' && <Home go={go} />}
    {view.v === 'dict' && <DictView go={go} />}
    {view.v === 'word' && <WordView key={view.z} z={view.z} from={view.from} go={go} />}
    {view.v === 'stats' && <Stats go={go} />}
    {view.v === 'more' && <More go={go} />}
    {view.v === 'read' && <ReadView go={go} />}
    {view.v === 'text' && <TextView key={view.x} x={view.x} from={view.from} go={go} />}
    {view.v === 'family' && <Family go={go} />}
    {view.v === 'gram' && <GramView go={go} />}
    {view.v === 'topic' && <TopicView key={view.t} t={view.t} go={go} />}
    {view.v === 'lesson' && <LessonView key={view.g} g={view.g} from={view.from} go={go} />}
    {view.v === 'learn' && <Learn done={() => go({ v: 'home' })} />}
    {view.v === 'place' && <Place done={() => go({ v: 'home' })} />}
    {!full && <nav className="tabs" aria-label="Hauptmenü"><div>{([['home', 'Heute', D.home], ['read', 'Lesen', D.read], ['dict', 'Wörter', D.dict], ['gram', 'Grammatik', D.gram], ['stats', 'Statistik', D.stats]] as const).map(([v, l, d]) =>
      <button key={v} aria-current={tab === v ? 'page' : undefined} onClick={() => go({ v })}><I d={d} />{l}</button>)}</div></nav>}
  </div>
}

const Steps = ({ l }: { l: Lvl }) => <div className="steps" role="img" aria-label={`HSK-Stand ${lvl(l.score)}`}>{[1, 2, 3, 4, 5, 6, 7].map((k) =>
  <span key={k} style={k === l.next ? { color: 'var(--tx)' } : undefined}><div className="bar"><i style={{ width: `${k <= l.L ? 100 : k === l.next ? (l.score - l.L) * 100 : 0}%` }} /></div>{k === 7 ? '7–9' : k}</span>)}</div>

const useLevel = () => { const a = useApp(); return useMemo(() => ({ l: level(a.st, a.d, Date.now()), fc: forecast(a.evs, a.d, a.st, Date.now()) }), [a.evs, a.d, a.st]) }
const etaText = (l: Lvl, fc: Fc, k = 1) => fc.eta ? `HSK ${l.next === 7 ? '7–9' : l.next} am ${date(Date.now() + fc.eta.days * DAY / k)}` : fc.readyDay ? `Prognose ab ${date(fc.readyDay * DAY)}` : 'Noch keine Prognose'

const Row = ({ z, py, t, s }: { z: string; py: string; t: string; s: string }) => <div className="item"><span className="hz lc" style={{ fontSize: 28 }}><ruby>{z}<rt>{py}</rt></ruby></span><span className="grow"><b style={{ fontWeight: 500 }}>{t}</b><span className="sm mu" style={{ display: 'block' }}>{s}</span></span></div>
/** Nächster Lesetext: ungelesen, mit den wenigsten neuen Wörtern. */
function usePick() {
  const a = useApp(), { lex } = useLex()
  return useMemo(() => { const last = new Map(a.st.reads.map((r) => [r.x, r.t])); return allTexts(a.st.texts).filter((t) => t.body.length < 700).map((t) => ({ t, c: cover(segment(t.body, a.d, lex, a.st.split), a.st) })).sort((x, y) => (last.get(x.t.x) ?? 0) - (last.get(y.t.x) ?? 0) || x.c.fresh.length - y.c.fresh.length)[0] }, [a.evs, lex])
}
function Home({ go }: { go: (v: View) => void }) {
  const a = useApp(), q = useMemo(() => queue(a.st, a.d, a.set, Date.now()), [a.st, a.d, a.set]), { l, fc } = useLevel()
  const pick = usePick(), gram = useSuggest().due
  const today = a.st.days.get(dayOf(Date.now())) ?? 0, pr = problems(a.st).slice(0, 3)
  const secure = useMemo(() => [...charRecall(a.st, Date.now()).values()].filter((r) => r >= 0.8).length, [a.st])
  if (!a.st.placed) return <main className="col"><Head t="Willkommen" right={<button className="ico mu" style={{ marginRight: -10 }} aria-label="Einstellungen" onClick={() => go({ v: 'more' })}><I d={D.cog} /></button>} />
    <p>Zuerst findet die App heraus, welche Zeichen du noch kennst. Du siehst je 30 Zeichen und tippst nur die an, die du nicht sicher kennst.</p>
    <p className="mu sm">Dauer etwa 7 Minuten. Du kannst jederzeit aufhören, der Rest gilt dann als unbekannt.</p>
    <button className="main" onClick={() => go({ v: 'place' })}>Einstufung starten</button>
    <button className="sec" onClick={() => void log([{ k: 'done' }])}>Ohne Einstufung bei null beginnen</button>
    {DEMO && <button className="sec" onClick={() => void loadSample()}>Mit Beispieldaten ausprobieren</button>}
    <Backup /></main>
  return <main className="col"><Head t="Heute" sub={new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })} right={<button className="ico mu" style={{ marginRight: -10 }} aria-label="Einstellungen" onClick={() => go({ v: 'more' })}><I d={D.cog} /></button>} />
    <section className="card"><div className="between"><h2>Deine Lerneinheit</h2><span className="mono sm mu">{a.set.minutes} min</span></div>
      <Row z="认" py="rèn" t="Erkennen" s={`${q.cards.length} Wörter${q.neu ? `, davon ${q.neu} neu` : ''}${q.due > q.cards.length - q.neu ? `. ${q.due - q.cards.length + q.neu} weitere warten` : ''}`} />
      <Row z={gram ? '语' : '听'} py={gram ? 'yǔ' : 'tīng'} t={gram ? 'Grammatik' : 'Tippen nach Gehör'} s={gram ? (a.st.gram.has(gram) ? 'Wiederholung' : 'Neue Lektion') : `${q.sents.length} Sätze`} />
      {pick && <Row z="读" py="dú" t="Lesen" s={`${pick.t.sub || pick.t.title}, ${pick.c.fresh.length} ${pick.c.fresh.length === 1 ? 'neues Wort' : 'neue Wörter'}`} />}
      <button className="main" onClick={() => go({ v: 'learn' })}>{today ? 'Weiterlernen' : 'Jetzt lernen'}</button>
      {today > 0 && <div className="sm mu">Heute schon {today} Antworten</div>}</section>
    {pr.length > 0 && <section className="stack"><h2>Deine Problemzeichen</h2><div className="tiles">{pr.map((p) => <button key={p.z} onClick={() => go({ v: 'word', z: p.z, from: { v: 'home' } })}>
      <span className="hz" style={{ fontSize: 30 }}><ruby>{p.z}<rt>{a.d.charPy.get(p.z)}</rt></ruby></span><span className="sm mu" style={{ display: 'block' }}>{ERR[p.e]}</span><div className="bar e" style={{ height: 5, marginTop: 4 }}><i style={{ width: `${p.v * 100}%` }} /></div></button>)}</div></section>}
    <button className="card" style={{ textAlign: 'left' }} onClick={() => go({ v: 'stats' })}><span className="row" style={{ alignItems: 'baseline', width: '100%' }}><b style={{ fontWeight: 600 }}>HSK</b><span className="mono" style={{ fontSize: 24, fontWeight: 500 }}>{lvl(l.score)}</span><span className="sm mu" style={{ marginLeft: 'auto' }}>{etaText(l, fc)}</span></span><div style={{ width: '100%' }}><Steps l={l} /></div></button>
    <div className="sm mu">{secure} Zeichen sitzen sicher</div><Backup /></main>
}

function Backup() {
  const { sync: s, volatile } = useApp()
  if (volatile) return <p className="note">Dieser Browser speichert hier nichts dauerhaft. Dein Stand geht beim Schließen verloren.</p>
  if (s.state === 'off') return null
  if (s.state === 'out') return <p className="note">Nur auf diesem Gerät gespeichert. <a className="lc" href="/login">Anmelden und sichern</a></p>
  return <p className={`sm ${s.state === 'error' ? 'err' : 'mu'}`}>{s.state === 'busy' ? 'Wird gesichert …' : s.state === 'error' ? s.msg : s.open ? `${s.open} Antworten noch nicht gesichert` : 'Alles gesichert'}{s.at && s.state !== 'busy' ? `, zuletzt ${new Date(s.at).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}` : ''}</p>
}

function Place({ done }: { done: () => void }) {
  const { d } = useApp(), all = useMemo(() => [1, 2, 3].flatMap((k) => d.chars[k]), [d]), [p, setP] = useState(0), [m, setM] = useState<Record<string, 0 | 1>>({}), out = useRef<NewEv[]>([])
  const page = all.slice(p * 30, p * 30 + 30), pages = Math.ceil(all.length / 30)
  const finish = async () => { await log([...out.current, { k: 'done' }]); done() }
  const next = (none: boolean) => {
    out.current.push(...page.map((z) => ({ k: 'place' as const, z, v: none ? 0 as const : m[z] ?? 2 as const })))
    if (p + 1 >= pages) void finish(); else { setP(p + 1); setM({}); scrollTo(0, 0) }
  }
  return <main className="col full"><header className="row"><div className="bar grow"><i style={{ width: `${(p / pages) * 100}%` }} /></div><span className="mono sm mu">{p + 1} / {pages}</span></header>
    <div><h1 style={{ fontSize: 21 }}>Welche kennst du nicht sicher?</h1><p className="sm mu">Einmal tippen: <span className="lc">unsicher</span>. Zweimal: <span className="err">unbekannt</span>. Kennen heißt: Klang und Bedeutung.</p></div>
    <div className="grid">{page.map((z) => { const v: number = m[z] ?? 2; return <button key={z} className={`hz u${v}`} aria-label={`${z} ${['unbekannt', 'unsicher', 'bekannt'][v]}`} onClick={() => setM((q) => { const n = { ...q }; if (v === 2) n[z] = 1; else if (v === 1) n[z] = 0; else delete n[z]; return n })}>{z}<small>{v === 2 ? '\u00a0' : v ? 'unsicher' : 'unbek.'}</small></button> })}</div>
    <div className="stack" style={{ marginTop: 'auto' }}><button className="main" onClick={() => next(false)}>{p + 1 >= pages ? 'Fertig' : 'Weiter'}</button>
      <div className="row"><button className="sec grow" onClick={() => next(true)}>Keines davon</button><button className="sec grow" onClick={() => void finish()}>Hier aufhören</button></div></div></main>
}

function Learn({ done }: { done: () => void }) {
  const a = useApp(), [q] = useState(() => queue(a.st, a.d, a.set, Date.now())), [cards, setCards] = useState(q.cards), [i, setI] = useState(0), [si, setSi] = useState(0), [ok, setOk] = useState({ n: 0, r: 0 })
  const [g] = useState(useSuggest().due), [gnew] = useState(() => !!g && !a.st.gram.has(g)), [text] = useState(usePick()), [gd, setGd] = useState(false), [rd, setRd] = useState(false)
  const sents = g ? [] : q.sents, again = useRef(new Set<string>()), total = cards.length + sents.length + (g ? 1 : 0) + (text ? 1 : 0), pos = i + si + (g && gd ? 1 : 0) + (rd ? 1 : 0)
  const mark = (r: boolean) => setOk((o) => ({ n: o.n + 1, r: o.r + (r ? 1 : 0) }))
  let body: ReactNode
  if (i < cards.length) { const w = cards[i], rep = again.current.has(w.z); body = <Card key={`${i}${w.z}`} w={w} rep={rep} answer={(g, e, ms) => {
    if (!rep) { void log([{ k: 'rev', z: w.z, g, ms, ...(e ? { e } : {}) }]); mark(g > 1) }
    if (g === 1) { again.current.add(w.z); setCards((c) => { const n = [...c]; n.splice(Math.min(n.length, i + 6), 0, w); return n }) }
    setI(i + 1); scrollTo(0, 0)
  }} /> }
  else if (g && !gd) body = gnew ? <><h1>Grammatik</h1><LessonBody g={g} onDone={() => { setGd(true); scrollTo(0, 0) }} /></> : <Build g={g} big onDone={() => { setGd(true); scrollTo(0, 0) }} />
  else if (si < sents.length) body = <Type key={si} s={sents[si]} next={(r) => { mark(r); setSi(si + 1); scrollTo(0, 0) }} />
  else if (text && !rd) body = <Reader x={text.t.x} onDone={() => { setRd(true); scrollTo(0, 0) }} />
  else body = <div className="stack" style={{ margin: 'auto 0', textAlign: 'center' }}><h1>Geschafft</h1><p>{ok.r} von {ok.n} richtig</p><p className="sm mu">{ok.n - ok.r > 0 ? 'Was gefehlt hat, kommt morgen wieder.' : 'Morgen geht es weiter.'}</p><button className="main" onClick={() => { void sync(); done() }}>Fertig</button></div>
  return <main className="col full"><header className="row"><button className="ico" style={{ marginLeft: -12 }} aria-label="Beenden" onClick={() => { void sync(); done() }}><I d={D.close} /></button><div className="bar grow"><i style={{ width: `${(pos / Math.max(1, total)) * 100}%` }} /></div><span className="mono sm mu">{Math.min(pos + 1, total)} / {total}</span></header>{body}</main>
}

function Card({ w, rep, answer }: { w: Word; rep: boolean; answer: (g: 1 | 2 | 3 | 4, e: Err | undefined, ms: number) => void }) {
  const a = useApp(), t0 = useRef(Date.now()), ms = useRef(0), [step, setStep] = useState<'ask' | 'show' | 'why'>('ask')
  const c = a.st.rec.get(w.z), now = Date.now(), isNew = !c, n = [...w.z].length
  const ivl = useMemo(() => ([1, 2, 3, 4] as const).map((g) => { const r = f.next(c ?? { due: new Date(now), stability: 0, difficulty: 0, elapsed_days: 0, scheduled_days: 0, learning_steps: 0, reps: 0, lapses: 0, state: 0 }, new Date(now), g).card; return Math.max(1, r.scheduled_days) }), [w.z]) // eslint-disable-line
  const fo = a.st.found.get(w.z), s = fo ? undefined : a.d.sents.find((q) => q.toks.some((t) => t[0] === w.z)), { lex } = useLex(), ph = useMemo(() => s || fo ? undefined : storyLine(w.z, a.d) ?? a.d.phrases.find((p) => p[0].includes(w.z) && p[0] !== w.z && segment(p[0], a.d, lex).some((t) => t.t === w.z)), [w.z, lex])
  const show = () => { ms.current = Date.now() - t0.current; setStep('show'); say(w.z) }
  return <><section className="card grow" style={{ alignItems: 'center', gap: 8 }}>
    <span className="sm lc" style={{ minHeight: 20 }}>{rep ? 'Noch einmal' : isNew ? 'Neues Wort' : ''}</span>
    <div className={`hz big l${n}`} lang="zh-CN">{w.z}</div>
    {step !== 'ask' && <><div className="row" style={{ gap: 4 }}><span style={{ fontSize: 24, fontWeight: 500 }}>{joinPy(w.py)}</span><Say t={w.z} /></div>
      <div style={{ fontSize: 19, textAlign: 'center' }}>{mean(w, a.set.en)}</div>
      {n > 1 && <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center', marginTop: 8 }}>{[...w.z].map((ch, k) => <span key={k} style={{ background: 'var(--s2)', borderRadius: 12, padding: '8px 12px' }} className="row"><span className="hz" style={{ fontSize: 26 }}>{ch}</span><span className="sm" style={{ maxWidth: 110 }}>{w.py.split(' ')[k]}<span className="mu" style={{ display: 'block' }}>{(a.d.byZ.get(ch) ? mean(a.d.byZ.get(ch)!, a.set.en) : '').split(/[;,]/)[0]}</span></span></span>)}</div>}
      {fo && <div style={{ width: '100%', borderTop: '1px solid var(--line)', paddingTop: 8, marginTop: 8 }}><Ruby toks={readingTokens(fo.s, a.d, lex)} /><div className="sm mu">Hier hast du das Wort gefunden</div></div>}
      {(s || ph) && <div style={{ width: '100%', borderTop: '1px solid var(--line)', paddingTop: 8, marginTop: 8 }}><Ruby toks={s ? s.toks : readingTokens(ph![0], a.d, lex)} /><div className="sm mu">{s ? s.de : ph![1]}</div></div>}
      {c?.last_review && !rep && <div style={{ width: '100%', marginTop: 'auto' }}><Forget t={(now - +c.last_review) / DAY} S={c.stability} now={now} /></div>}</>}
  </section>
    {step === 'ask' && <button className="main" autoFocus onClick={show}>Aufdecken</button>}
    {step === 'show' && (rep ? <div className="row"><button className="sec grow err" onClick={() => answer(1, undefined, ms.current)}>Noch nicht</button><button className="main grow" onClick={() => answer(3, undefined, ms.current)}>Gewusst</button></div>
      : <div className="grades">{(['Nochmal', 'Schwer', 'Gut', 'Leicht'] as const).map((l, k) => <button key={l} className={k === 0 ? 'err' : k === 2 ? 'lc' : ''} onClick={() => k === 0 ? (isNew ? answer(1, 'm', ms.current) : setStep('why')) : answer((k + 1) as 2 | 3 | 4, undefined, ms.current)}>{l}<small>{ivl[k]} d</small></button>)}</div>)}
    {step === 'why' && <div className="stack"><div>Was hat gefehlt?</div><div className="grades" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>{(['m', 's', 'c'] as Err[]).map((e) => <button key={e} style={{ fontSize: 14, fontWeight: 500 }} onClick={() => answer(1, e, ms.current)}>{ERR[e]}</button>)}</div></div>}</>
}

function Type({ s, next }: { s: Sent; next: (ok: boolean) => void }) {
  const a = useApp(), [v, setV] = useState(''), [res, setRes] = useState<null | { ok: boolean; bad: Set<number>; pairs: [string, string][]; none: boolean }>(null), t0 = useRef(Date.now())
  useEffect(() => { const t = setTimeout(() => say(s.zh), 250); return () => clearTimeout(t) }, [s])
  const check = (ans: string) => {
    const want = strip(s.zh), got = align(want, strip(ans)), bad = new Set<number>(), pairs: [string, string][] = []
    ;[...want].forEach((c, i) => { if (got[i] !== c) { bad.add(i); const g = got[i]; if (g && plain(a.d.charPy.get(g) ?? '') === plain(a.d.charPy.get(c) ?? '?')) pairs.push([c, g]) } })
    void log([{ k: 'typ', s: s.zh, a: ans, ms: Date.now() - t0.current }]); setRes({ ok: !bad.size && strip(ans).length === want.length, bad, pairs, none: !strip(ans) })
  }
  return <form className="stack grow" style={{ gap: 16 }} onSubmit={(e) => { e.preventDefault(); if (res) next(res.ok); else if (strip(v)) check(v) }}>
    <h1 style={{ fontSize: 22 }}>Was hörst du?</h1>
    <div className="row"><button type="button" className="main row" style={{ justifyContent: 'center' }} onClick={() => say(s.zh)}><I d={D.say} s={22} />Anhören</button><button type="button" className="sec" style={{ minHeight: 54 }} onClick={() => say(s.zh, 0.5)}>Langsam</button></div>
    <label className="stack sm mu" style={{ gap: 6 }}>Mit der Pinyin-Tastatur tippen<input className="field hz" style={{ fontSize: 24, minHeight: 60, color: 'var(--tx)' }} lang="zh-CN" autoComplete="off" autoCorrect="off" value={v} readOnly={!!res} onChange={(e) => setV(e.target.value)} /></label>
    {res && <section className="card" role="status"><h2 className={res.ok ? 'okc' : ''}>{res.ok ? 'Richtig' : res.none ? 'So wäre es richtig' : res.bad.size ? 'Fast richtig' : 'Ein Zeichen zu viel'}</h2><Ruby toks={s.toks} bad={res.bad} /><div className="sm mu">{s.de}</div></section>}
    {res?.pairs.map(([x, y]) => <section key={x} className="stack"><h2>Diese beiden klingen ähnlich</h2><div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>{[x, y].map((z) => <div key={z} className="card" style={{ gap: 2 }}><span className="hz" style={{ fontSize: 54, lineHeight: 1.3 }}>{z}</span><b style={{ fontWeight: 500 }}>{a.d.charPy.get(z)}</b><span className="sm mu">{a.d.byZ.get(z) ? mean(a.d.byZ.get(z)!, a.set.en) : ''}</span></div>)}</div></section>)}
    <div className="stack" style={{ marginTop: 'auto' }}>{res ? <button className="main" type="submit" autoFocus>Weiter</button> : <><button className="main" type="submit" disabled={!strip(v)}>Prüfen</button><button type="button" className="sec" onClick={() => check('')}>Weiß ich nicht</button></>}</div></form>
}

function DictView({ go }: { go: (v: View) => void }) {
  const a = useApp(), [q, setQ] = useState(() => sessionStorage.getItem('q') ?? '')
  const hits = useMemo(() => {
    const s = q.trim().toLowerCase(), p = plain(s).replace(/[\s'’]/g, ''); if (!s) return []
    const han = /[\u4e00-\u9fff]/.test(s)
    return a.d.words.map((w) => {
      if (han) return { w, r: w.z === s ? 0 : w.z.startsWith(s) ? 1 : w.z.includes(s) ? 2 : s.includes(w.z) ? 3 : 9 }
      const wp = plain(w.py).replace(/ /g, ''), g = `${w.de}; ${w.en}`.toLowerCase(), words = g.split(/[^a-zäöüß]+/)
      return { w, r: wp === p ? 0 : words[0] === s ? 0.5 : words.includes(s) ? 1 : p && wp.startsWith(p) ? 2 : s.length > 2 && g.includes(s) ? 3 : 9 }
    }).filter((x) => x.r < 9).sort((x, y) => x.r - y.r || x.w.fr - y.w.fr).slice(0, 50).map((x) => x.w)
  }, [q, a.d])
  const mine = useMemo(() => [...a.st.rec].filter(([, c]) => !c.syn).sort((x, y) => y[1].born - x[1].born).slice(0, 30).map(([z]) => a.d.byZ.get(z)!).filter(Boolean), [a.st, a.d])
  const list = q.trim() ? hits : mine
  return <main className="col"><Head t="Wörter" /><label className="row field" style={{ background: 'var(--s2)', border: 0 }}><span className="mu"><I d={D.find} s={20} /></span><input aria-label="Wörterbuch durchsuchen" placeholder="Zeichen, Pinyin oder Deutsch" value={q} onChange={(e) => { setQ(e.target.value); try { sessionStorage.setItem('q', e.target.value) } catch { /* egal */ } }} style={{ flex: 1, minWidth: 0, border: 0, background: 'none', outline: 'none', height: 50 }} /></label>
    {!q.trim() && <h2>{mine.length ? 'Zuletzt gelernt' : 'Rund 10.000 Wörter aus HSK 1 bis 9'}</h2>}
    {q.trim() && !hits.length && <p className="mu">Nichts gefunden. Das Wörterbuch enthält nur den HSK-Wortschatz.</p>}
    <div>{list.map((w) => <button key={w.z} className="item" onClick={() => go({ v: 'word', z: w.z, from: { v: 'dict' } })}><span className="hz" style={{ fontSize: 24, minWidth: 76 }}>{w.z}</span><span className="grow">{joinPy(w.py)}<span className="sm mu" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{mean(w, a.set.en)}</span></span><span className="sm mu">{w.lv ? `HSK ${w.lv === 7 ? '7–9' : w.lv}` : 'eigenes Wort'}</span></button>)}</div></main>
}

function WordView({ z, from, go }: { z: string; from: View; go: (v: View) => void }) {
  const a = useApp(), { lex } = useLex(), w = a.d.byZ.get(z), c = a.st.rec.get(z), k = [...z].length === 1 ? a.st.skill.get(z) : undefined, now = Date.now()
  const t = c?.last_review ? (now - +c.last_review) / DAY : 0, r = recall(c, now), S2 = c ? f.next(c, new Date(now), 3).card.stability : 0
  const inW = a.d.words.filter((q) => q.z !== z && q.z.includes(z)).sort((x, y) => x.fr - y.fr).slice(0, 5), ss = a.d.sents.filter((s) => s.zh.includes(z)).slice(0, 2), ph = a.d.phrases.filter((p, i, l) => p[0].includes(z) && strip(p[0]) !== z && l.findIndex((q) => strip(q[0]) === strip(p[0])) === i).slice(0, 3)
  const here: View = { v: 'word', z, from }, wait = a.st.added.includes(z)
  const pr = [...z].length === 1 ? (parts as unknown as Record<string, [string, string]>)[z] : undefined, pt = pr && (pr[0] ? [[pr[0], 'Klang'], [pr[1], 'Bedeutung']] : [...pr[1]].map((x) => [x, 'Teil']))
  const conf = [...a.st.conf].filter(([p]) => p.includes(z)).map(([p, n]) => [[...p].find((x) => x !== z)!, n] as const)
  return <main className="col"><header className="row" style={{ gap: 4 }}><button className="ico" style={{ marginLeft: -12 }} aria-label="Zurück" onClick={() => go(from)}><I d={D.back} /></button><span className="sm mu">{!w ? 'nur Teil von Wörtern' : w.lv ? `HSK ${w.lv === 7 ? '7–9' : w.lv}, Häufigkeit Platz ${w.fr.toLocaleString('de-DE')}` : 'eigenes Wort'}</span></header>
    <section className="row"><h1 className="hz" style={{ fontSize: [...z].length > 2 ? 52 : 80, fontWeight: 500 }}>{z}</h1><div className="grow"><div style={{ fontSize: 24, fontWeight: 500 }}>{joinPy(w?.py ?? a.d.charPy.get(z) ?? '')}</div><div>{w ? mean(w, a.set.en) : ''}</div></div><Say t={z} /></section>
    {c?.last_review ? <section className="card"><div><h2>{c.ok ? `Heute weißt du es zu ${Math.round(r * 100)} %` : 'Zuletzt nicht gewusst'}</h2><div className="sm mu">{+c.due <= now ? 'Jetzt fällig' : `Fällig am ${date(+c.due)}`}, S = {de(c.stability)} Tage{c.syn ? ' (aus der Einstufung geschätzt)' : ''}</div></div>{c.ok && <><Forget t={t} S={c.stability} S2={S2} now={now} /><div className="sm mu">Gestrichelt: wenn du es heute richtig hast</div></>}</section>
      : w && <div className="stack"><div className="row"><button className="main grow" disabled={wait} onClick={() => void log([{ k: 'add', z, fam: false }])}>{wait ? 'Kommt als Nächstes dran' : 'Lernen'}</button>{!a.st.fam.has(z) && <button className="sec" style={{ minHeight: 54 }} onClick={() => void log([{ k: 'add', z, fam: true }])}>Familienwort</button>}</div>{a.st.fam.has(z) && <span className="sm mu">Als Familienwort markiert, kommt öfter dran.</span>}</div>}
    {k && k.n > 0 && <section className="card"><div className="between"><h2>Deine letzten {k.hist.length} Antworten</h2><span className="mono sm">{k.n} gesamt</span></div><div className="row" style={{ gap: 6, alignItems: 'flex-end', height: 24 }}>{k.hist.map((h, i) => <span key={i} title={['richtig', 'langsam', 'falsch'][h]} style={{ flex: 1, borderRadius: 3, height: [8, 15, 24][h], background: ['var(--mu)', 'var(--learn)', 'var(--err)'][h] }} />)}</div><div className="sm mu">hoch: falsch, mittel: langsam, niedrig: richtig</div>
      {(['m', 's', 'c'] as Err[]).map((e) => <div key={e} className="row sm"><span style={{ width: 100 }}>{ERR[e]}</span><div className="bar e grow"><i style={{ width: `${k[e] * 100}%` }} /></div><span className="mono">{de(k[e], 2)}</span></div>)}
      {conf.map(([o, n]) => <button key={o} className="sm lc" style={{ textAlign: 'left', minHeight: 40 }} onClick={() => go({ v: 'word', z: o, from: here })}>{n}-mal mit {o} ({a.d.charPy.get(o)}) verwechselt</button>)}</section>}
    {pt && <section className="stack"><h2>Bausteine</h2><div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))' }}>{pt.map(([c0, role]) => <div key={c0 + role} className="card row" style={{ flexDirection: 'row', padding: '8px 14px' }}><span className="hz" style={{ fontSize: 30 }}>{c0}</span><span className="sm">{role}<span className="mu" style={{ display: 'block' }}>{role === 'Klang' ? a.d.charPy.get(c0) ?? '' : a.d.byZ.get(c0) ? mean(a.d.byZ.get(c0)!, a.set.en).split(/[;,]/)[0] : ''}</span></span></div>)}</div></section>}
    {[...z].length > 1 && <section><h2>Zeichen</h2>{[...z].map((ch, i) => <button key={i} className="item" onClick={() => go({ v: 'word', z: ch, from: here })}><span className="hz" style={{ fontSize: 24, minWidth: 50 }}>{ch}</span><span className="grow">{w?.py.split(' ')[i]}<span className="sm mu" style={{ display: 'block' }}>{a.d.byZ.get(ch) ? mean(a.d.byZ.get(ch)!, a.set.en) : ''}</span></span></button>)}</section>}
    {inW.length > 0 && <section><h2>In Wörtern</h2>{inW.map((q) => <button key={q.z} className="item" onClick={() => go({ v: 'word', z: q.z, from: here })}><span className="hz" style={{ fontSize: 23, minWidth: 80 }}>{q.z}</span><span className="grow">{joinPy(q.py)}<span className="sm mu" style={{ display: 'block' }}>{mean(q, a.set.en)}</span></span></button>)}</section>}
    <Mini z={z} go={go} here={here} />
    {(ss.length > 0 || ph.length > 0) && <section className="stack"><h2>Beispiele</h2>{ss.map((s) => <div key={s.zh}><div className="row"><span className="grow"><Ruby toks={s.toks} /></span><Say t={s.zh} /></div><div className="sm mu">{s.de}</div></div>)}{ph.map(([p, g]) => <div key={p}><Ruby toks={readingTokens(p, a.d, lex)} /><div className="sm mu">{g}</div></div>)}</section>}
  </main>
}

/** Texte zu einem Zeichen: vorhandene Geschichten, sonst ein kurzer KI-Text. */
function Mini({ z, go, here }: { z: string; go: (v: View) => void; here: View }) {
  const a = useApp(), { lex } = useLex(), [msg, setMsg] = useState(''), hit = allTexts(a.st.texts).filter((t) => t.body.includes(z)).slice(0, 3)
  const make = async () => { setMsg('Mini-Text wird geschrieben …'); try { const s = await story(a.d, a.st, lex, { focus: [...z].slice(0, 4), mini: true }), x = `t${Date.now().toString(36)}`; await log([{ k: 'text', x, title: s.titleDe ? `${s.title} | ${s.titleDe}` : s.title, body: s.zh.join('\n'), src: 'ai', ...(s.de.length ? { de: s.de.join('\n') } : {}) }]); go({ v: 'text', x, from: here }) } catch (e) { setMsg(e instanceof Error ? e.message : 'Nicht verfügbar') } }
  return <section><h2>In Texten</h2>{hit.map((t) => <button key={t.x} className="item" onClick={() => go({ v: 'text', x: t.x, from: here })}><span className="grow" style={{ fontSize: 19 }}><ReadTitle text={t.title} lex={lex} /></span><span className="sm mu">{t.sub}</span></button>)}<button className="sec" style={{ width: '100%', marginTop: 10 }} disabled={msg.endsWith('…')} onClick={() => void make()}>Mini-Text mit {z} schreiben</button>{msg && <p className="sm mu" role="status">{msg}</p>}</section>
}
function Stats({ go }: { go: (v: View) => void }) {
  const a = useApp(), { l, fc } = useLevel(), [min, setMin] = useState(a.set.minutes), pr = problems(a.st), e = a.st.errs, tot = e.m + e.s + e.c
  const med = [...a.st.ms].sort((x, y) => x - y)[Math.floor(a.st.ms.length / 2)], k = min / a.set.minutes, lim = l.ch.p <= l.wo.p ? 'Zeichen' : 'Wörter'
  const secure = [...charRecall(a.st, Date.now()).values()].filter((r) => r >= 0.8).length, kept = a.st.calib.length ? a.st.calib.filter((p) => p.ok).length / a.st.calib.length : null
  if (!a.st.placed) return <main className="col"><Head t="Statistik" /><p className="mu">Nach der Einstufung siehst du hier deinen Stand.</p></main>
  const lvName = l.next === 7 ? '7–9' : String(l.next)
  return <main className="col"><Head t="Statistik" sub={`${a.st.n} Antworten an ${a.st.days.size} Tagen`} />
    <div className="kpis"><div><b>{secure}</b><span>Zeichen sicher</span></div><div><b>{kept === null ? '–' : `${Math.round(kept * 100)} %`}</b><span>behalten{kept !== null && a.st.calib.length > 9 ? ` ± ${Math.max(1, Math.round(100 * Math.sqrt(kept * (1 - kept) / a.st.calib.length)))}` : ''}</span></div><div><b>{med ? `${de(med / 1000)} s` : '–'}</b><span>Antwortzeit (Median)</span></div></div>
    <section className="card"><div className="row" style={{ alignItems: 'flex-end' }}><span className="mono" style={{ fontSize: 60, lineHeight: 1, fontWeight: 500, letterSpacing: -3 }}>{lvl(l.score)}</span><span>{l.L ? `HSK ${l.L} erreicht` : 'Auf dem Weg zu HSK 1'}<span className="sm mu" style={{ display: 'block' }}>{Math.round((l.score - l.L) * 100)} % des Wegs zu HSK {lvName}</span></span></div><Steps l={l} />
      {([['Zeichen', l.ch], ['Wörter', l.wo]] as const).map(([n, q]) => <div key={n} className="stack" style={{ gap: 5 }}><div className="between"><span>{n}{n === lim && <span className="sm lc"> bremst gerade</span>}</span><span className="mono">{lvl(l.L + Math.min(q.p, 0.999))}</span></div><div className="bar"><i style={{ width: `${q.p * 100}%` }} /></div><span className="sm mu">{Math.round(q.have)} von {Math.round(q.need)} nötigen aus HSK {lvName}</span></div>)}</section>
    <section className="card"><div><h2>{fc.eta ? `${etaText(l, fc, k)}, ± ${Math.max(1, Math.round(fc.eta.sig / k))} Tage` : 'Zeit bis zur nächsten Stufe'}</h2><p className="sm mu">{fc.eta ? `${Math.round(fc.eta.days / k)} Tage bei ${de(fc.eta.rate * k)} ± ${de(fc.eta.srate * k)} ${fc.eta.unit} am Tag` : fc.readyDay ? `Die App braucht 14 Tage Daten. Die Prognose erscheint am ${date(fc.readyDay * DAY)}.` : 'Dein Stand wächst gerade nicht. Mit ein paar Lerntagen erscheint wieder eine Prognose.'}</p></div>
      <LevelChart fc={fc.eta ? { ...fc, eta: { ...fc.eta, days: fc.eta.days / k, sig: fc.eta.sig / k } } : fc} today={dayOf(Date.now())} target={l.next} />
      {fc.eta && <><div className="sm mu">Wenn du täglich so lange lernst:</div><Seg v={min} set={setMin} o={[[15, '15 min'], [25, '25 min'], [40, '40 min']]} /></>}</section>
    <section className="card"><div><h2>Vergessenskurve</h2><p className="sm mu">Punkte: deine Quote mit 1σ. Linie: Modell des Lernalgorithmus.</p></div><Calib st={a.st} /></section>
    {tot > 0 && <section className="card"><h2>Woran es scheitert</h2>{(['m', 's', 'c'] as Err[]).sort((x, y) => e[y] - e[x]).map((x) => <div key={x} className="row"><span style={{ width: 108 }}>{ERR[x]}</span><div className="bar e grow" style={{ height: 12 }}><i style={{ width: `${(e[x] / Math.max(e.m, e.s, e.c)) * 100}%` }} /></div><span className="mono sm" style={{ width: 44, textAlign: 'right' }}>{Math.round((e[x] / tot) * 100)} %</span></div>)}</section>}
    <section className="card"><div><h2>Problemzeichen</h2><p className="sm mu">{pr.length ? 'Fehlerwert von 0 bis 1, n: Antworten' : 'Keine. Ein Zeichen erscheint hier ab Fehlerwert 0,4 und vier Antworten.'}</p></div>{pr.length > 0 && <table><thead><tr><th>Zeichen</th><th>Fehlerart</th><th className="r">Wert</th><th className="r">n</th></tr></thead><tbody>{pr.slice(0, 15).map((p) => <tr key={p.z}><td><button className="hz" style={{ fontSize: 22, minHeight: 40 }} onClick={() => go({ v: 'word', z: p.z, from: { v: 'stats' } })}>{p.z}</button> <span className="sm mu">{a.d.charPy.get(p.z)}</span></td><td>{ERR[p.e]}</td><td className="r mono">{de(p.v, 2)}</td><td className="r mono">{p.n}</td></tr>)}</tbody></table>}</section>
    {a.st.reads.length > 0 && <section className="card"><div><h2>Lesen</h2><p className="sm mu">{a.st.reads.length} Texte, {a.st.reads.reduce((q, x) => q + x.n, 0).toLocaleString('de-DE')} Wörter. Anteil bekannter Wörter je Text:</p></div><div className="row" style={{ gap: 5, alignItems: 'flex-end', height: 90 }}>{a.st.reads.slice(-14).map((x, i) => <span key={i} title={`${Math.round(x.kn * 100)} %`} style={{ flex: 1, height: `${Math.max(4, x.kn * 100)}%`, background: 'var(--acc)', borderRadius: 3 }} />)}</div><div className="between sm mu"><span>früher</span><span className="mono">zuletzt {Math.round(a.st.reads.at(-1)!.kn * 100)} %</span></div></section>}
    {a.st.ms.length > 4 && <section className="card"><div><h2>Antwortzeit</h2><p className="sm mu">Sekunden bis zum Aufdecken. Ab 8 s zählt eine Antwort als langsam.</p></div><Hist ms={a.st.ms} /></section>}
    <button className="sec" onClick={() => void exportCsv().catch(() => {})}>Alle Antworten als CSV</button></main>
}

/** Freie Farbwahl: während des Ziehens nur Vorschau, gespeichert wird beim Schließen. */
function Pick({ v }: { v: string }) {
  const el = useRef<HTMLInputElement>(null), own = !COLORS.some(([h]) => h.toLowerCase() === v.toLowerCase())
  useEffect(() => { const e = el.current!, done = () => void saveSet({ btn: e.value.toUpperCase() }); e.addEventListener('change', done); return () => e.removeEventListener('change', done) }, [])
  return <label aria-pressed={own} title="Eigene Farbe" style={own ? { background: v } : undefined}><input ref={el} id="btncolor" type="color" aria-label="Eigene Farbe" defaultValue={isHex(v) ? v : '#F2B84B'} onInput={(e) => previewSet({ btn: e.currentTarget.value })} /></label>
}
function More({ go }: { go: (v: View) => void }) {
  const a = useApp(), [msg, setMsg] = useState(''), s = a.set
  return <main className="col"><Head t="Einstellungen" back={() => go({ v: 'home' })} />
    <section className="card"><h2>Lernen</h2><div className="stack"><span className="sm mu">Zeit am Tag</span><Seg v={s.minutes} set={(minutes) => void saveSet({ minutes })} o={[[15, '15 min'], [25, '25 min'], [40, '40 min']]} /></div><div className="stack"><span className="sm mu">Neue Wörter am Tag</span><Seg v={s.newPerDay} set={(newPerDay) => void saveSet({ newPerDay })} o={[[4, '4'], [8, '8'], [12, '12'], [20, '20']]} /></div><div className="stack"><span className="sm mu">Bedeutungen</span><Seg v={s.en ? 'en' : 'de'} set={(x) => void saveSet({ en: x === 'en' })} o={[['de', 'Deutsch'], ['en', 'Englisch']]} /></div></section>
    <section className="card"><h2>Darstellung</h2><Seg v={s.theme} set={(theme) => void saveSet({ theme })} o={[['dark', 'Dunkel'], ['light', 'Hell'], ['auto', 'Wie Gerät']]} /><div className="stack"><span className="sm mu">Farbe der Buttons</span><div className="swatches" role="group" aria-label="Farbe der Buttons">{COLORS.map(([h, l]) => <button key={h} aria-label={l} title={l} aria-pressed={s.btn.toLowerCase() === h.toLowerCase()} style={{ background: h }} onClick={() => void saveSet({ btn: h })} />)}<Pick v={s.btn} /></div><button className="main" type="button" onClick={() => say('好')}>So sehen Buttons aus</button></div></section>
    <section className="card"><h2>Sicherung</h2>{a.sync.state === 'off' ? <p className="sm mu">In dieser Vorschau gibt es keinen Abgleich.</p> : a.sync.user ? <><p className="sm">Angemeldet als {a.sync.user}</p><Backup /><div className="row"><button className="sec grow" onClick={() => void sync()}>Jetzt sichern</button><button className="sm mu" onClick={logout}>Abmelden</button></div>{a.offlineAuthUnavailable && <p className="sm err">Die Offline-Anmeldung ist in diesem Browser nicht verfügbar.</p>}</> : <Backup />}
      <div className="row"><button className="sec grow" onClick={() => void Promise.resolve(exportJson()).catch((e) => setMsg(e.message ?? 'Speichern abgelehnt'))}>Datei sichern</button><label className="sec grow" style={{ display: 'grid', placeItems: 'center', cursor: 'pointer' }}>Datei laden<input type="file" accept="application/json,.json" hidden onChange={async (e) => { const x = e.target.files?.[0]; if (!x) return; try { setMsg(`${await importJson(x)} Einträge übernommen`) } catch (q) { setMsg(q instanceof Error ? q.message : 'Datei konnte nicht gelesen werden') } e.target.value = '' }} /></label></div>{msg && <p className="sm" role="status">{msg}</p>}</section>
    {!DEMO && <section className="card"><h2>Alter Lernstand</h2><p className="sm mu">Daten aus der früheren Version bleiben getrennt. Nur wenn sie zu diesem Konto gehören, sichere sie als Datei und lade sie oben.</p><button className="sec" onClick={() => void exportLegacy().catch((e) => setMsg(e instanceof Error ? e.message : 'Alter Lernstand konnte nicht gesichert werden.'))}>Alten Lernstand sichern</button></section>}
    <button className="sec" onClick={() => go({ v: 'place' })}>Einstufung wiederholen</button>
    {DEMO && <section className="card"><h2>Vorschau</h2><div className="row"><button className="sec grow" onClick={() => void loadSample().then(() => go({ v: 'home' }))}>Beispieldaten laden</button><button className="sec grow err" onClick={() => void reset().then(() => go({ v: 'home' }))}>Alles zurücksetzen</button></div><p className="sm mu">Beides löscht, was du hier bisher gelernt hast.</p></section>}
    <p className="sm mu">HSK-Liste: drkameleon/complete-hsk-vocabulary (MIT), Englisch: CC-CEDICT (CC BY-SA), Deutsch: HanDeDict (CC BY-SA), angepasst. Bausteine: Make Me a Hanzi (LGPL). Beispielsätze, Geschichten und Grammatik sind KI-erstellt und noch nicht von Muttersprachlern geprüft.</p></main>
}

