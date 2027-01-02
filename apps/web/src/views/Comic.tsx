// Comics: Serienseite und Folge mit antippbaren Sprechblasen
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  finde,
  freigabe,
  gelesenAls,
  lesungen,
  satz,
  satzPinyin,
  schau,
  SERIEN,
  trenne,
  worte,
  type Blase,
  type Folge,
  type Panel,
  type Serie,
  type Stand,
} from '../logic/comics'
import { useLex } from './Read'
import { stop } from '../services/speech'
import { bild, bilder, brauche, useOffline } from '../services/offline'
import { useKept, usePos } from '../services/spot'
import { DEMO, log, saveSet, useApp } from '../services/store'
import { cover, status, type Lex } from '../logic/text'
import { WordSheet } from '../ui/WordSheet'
import { D, FindBtn, Head, I, Say, Seg, type Go, type View } from '../ui/ui'

const fehlt = (n: number) => `Noch ${n} ${n === 1 ? 'Wiederholung' : 'Wiederholungen'}`
const hinweis = (s: Stand, f: Folge, nr: number, vorher?: Stand) =>
  !s.offen ? (vorher?.gelesen ? fehlt(s.fehlen) : `Nach Folge ${nr}`) : f.panels.length ? '' : 'Kommt bald'

function useStand(serie: Serie) {
  const a = useApp()
  return useMemo(() => freigabe(a.evs, serie.folgen), [a.evs, serie])
}
const neue = (n: number) => (n === 1 ? '1 neues Wort' : `${n} neue Wörter`)

/** Karte über der Textliste */
export function ComicCard({ go }: { go: Go }) {
  return SERIEN.map((s) => <Card key={s.id} s={s} go={go} />)
}
function Card({ s, go }: { s: Serie; go: Go }) {
  const st = useStand(s),
    offen = st.findIndex((x) => !x.gelesen),
    i = offen < 0 ? s.folgen.length - 1 : offen,
    f = s.folgen[i]
  return (
    <button className="card ccard" onClick={() => go({ v: 'comics' })}>
      <img src={bild(s.bild)} alt="" width={96} height={96} />
      <span className="grow">
        <span className="sm mu">Comic</span>
        <b className="hz" lang="zh-CN">
          {s.titel}
        </b>
        <span>{s.titelDe}</span>
        <span className="sm mu">
          Folge {i + 1}: {f.titelDe}
          {hinweis(st[i], f, i, st[i - 1]) && ` · ${hinweis(st[i], f, i, st[i - 1])}`}
        </span>
      </span>
    </button>
  )
}

export function ComicsView({ go }: { go: Go }) {
  return (
    <main className="col">
      <Head t="Comics" back={() => go({ v: 'read' })} />
      {SERIEN.map((s) => (
        <Reihe key={s.id} s={s} go={go} />
      ))}
    </main>
  )
}
function Reihe({ s, go }: { s: Serie; go: Go }) {
  const a = useApp(),
    { lex } = useLex(),
    st = useStand(s),
    neu = useMemo(
      () => s.folgen.map((f) => cover(worte(f, a.d, lex, a.st.split), a.st).fresh.length),
      [s, a.d, a.st, lex],
    )
  return (
    <section className="stack">
      <img className="ccover" src={bild(s.bild)} alt="" />
      <div>
        <h2 className="hz" lang="zh-CN" style={{ fontSize: 26 }}>
          {s.titel}
        </h2>
        <p>{s.titelDe}</p>
      </div>
      <p className="mu">{s.text}</p>
      <Vorrat s={s} />
      <div>
        {s.folgen.map((f, i) => {
          const h = hinweis(st[i], f, i, st[i - 1])
          return (
            <button
              key={f.id}
              className="item"
              disabled={!!h}
              onClick={() => go({ v: 'comic', c: f.id, from: { v: 'comics' } })}
            >
              <span className="mono mu" style={{ minWidth: 24 }}>
                {i + 1}
              </span>
              <span className="grow">
                <span className="hz" lang="zh-CN" style={{ fontSize: 22 }}>
                  {f.titel}
                </span>
                <span className="sm mu" style={{ display: 'block' }}>
                  {f.titelDe}
                </span>
              </span>
              <span className="sm" style={{ textAlign: 'right' }}>
                {h || neue(neu[i])}
                {!h && (
                  <span className={st[i].gelesen ? 'okc' : 'mu'} style={{ display: 'block' }}>
                    {st[i].gelesen ? 'gelesen' : 'ungelesen'}
                  </span>
                )}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

/** Sind alle Folgen ohne Netz lesbar? */
function Vorrat({ s }: { s: Serie }) {
  const a = useApp(),
    { bekannt, da } = useOffline(),
    folgen = s.folgen.filter((f) => f.panels.length),
    fehlen = folgen.filter((f) => bilder(f.panels).some((b) => !da.has(b))).length
  if (DEMO || !bekannt || !folgen.length) return null
  return (
    <p className="sm mu" role="status">
      {!fehlen
        ? 'Alle Folgen sind offline verfügbar.'
        : `${fehlen} von ${folgen.length} ${folgen.length === 1 ? 'Folge' : 'Folgen'} noch nicht offline verfügbar. ` +
          (a.set.saver ? 'Mit „Daten sparen“ lädt eine Folge beim Öffnen.' : 'Sie laden im Hintergrund.')}
    </p>
  )
}
/** Panelbild. Kommt es ohne Netz nicht an, steht da, warum. */
function Bild({ p, spaet }: { p: Panel; spaet: boolean }) {
  const [weg, setWeg] = useState(false)
  useEffect(() => {
    if (!weg) return
    const neu = () => setWeg(false)
    addEventListener('online', neu)
    return () => removeEventListener('online', neu)
  }, [weg])
  const format = { aspectRatio: `${p.breite} / ${p.hoehe}` }
  if (weg)
    return (
      <div className="nobild" style={format}>
        <p>
          Dieses Bild ist noch nicht auf dem Gerät.{' '}
          <button className="lc" onClick={() => setWeg(false)}>
            Noch einmal versuchen
          </button>
        </p>
      </div>
    )
  return (
    <img
      src={bild(p.bild)}
      alt={p.alt}
      width={p.breite}
      height={p.hoehe}
      style={format}
      loading={spaet ? 'lazy' : undefined}
      decoding="async"
      onError={() => setWeg(true)}
    />
  )
}

/** Angetippt: ein Wort (i gesetzt) oder mit „DE“ der ganze Satz. id ist Panel und Blase. */
type Wahl = { id: string; b: Blase; i?: number; z?: string }

export function ComicView({ c, from, go }: { c: string; from: View; go: Go }) {
  const a = useApp(),
    { lex, err } = useLex(),
    [sel, setSel] = useState<Wahl | null>(null),
    [fertig, setFertig] = useKept('fertig', false),
    fund = finde(c),
    st = useStand(fund?.serie ?? SERIEN[0]),
    root = useRef<HTMLElement>(null)
  useEffect(() => stop, [])
  useEffect(() => {
    if (fund) brauche(fund.folge.panels)
  }, [c]) // eslint-disable-line
  usePos(root, '.panel')
  // Liegt die angetippte Blase unter der Karte, rückt die Seite nach.
  useEffect(() => {
    const k = root.current?.querySelector('.sheet')?.getBoundingClientRect(),
      b = sel && root.current?.querySelector(`[data-b="${sel.id}"]`)?.getBoundingClientRect()
    if (!k || !b || b.right < k.left || b.left > k.right) return
    const zuviel = b.bottom + 28 - k.top
    if (zuviel > 0)
      scrollBy({
        top: zuviel,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      })
  }, [sel?.id])
  const zurueck = (
    <button className="ico" style={{ marginLeft: -8 }} aria-label="Zurück" onClick={() => go(from)}>
      <I d={D.back} />
    </button>
  )
  if (!fund || !st[fund.nr].offen || !fund.folge.panels.length)
    return (
      <main className="col full">
        <header className="row">{zurueck}</header>
        <p className="mu">Diese Folge ist noch nicht offen.</p>
      </main>
    )
  const { folge: f, serie, nr } = fund,
    alle = worte(f, a.d, lex, a.st.split),
    co = cover(alle, a.st),
    next = serie.folgen[nr + 1],
    ns = st[nr + 1],
    gelesen = fertig || st[nr].gelesen
  const pick = (w: Wahl) => setSel(sel && sel.id === w.id && sel.i === w.i ? null : w)
  return (
    <main
      className="col full comic"
      ref={root}
      onKeyDown={(e) => e.key === 'Escape' && sel && setSel(null)}
      style={sel ? { paddingBottom: 300 } : undefined}
    >
      <header className="row">
        {zurueck}
        <div className="grow">
          <h1 className="hz" lang="zh-CN">
            {f.titel}
          </h1>
          <div className="sm mu">
            Folge {nr + 1} · {f.titelDe}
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
      <div className="row sm mu">
        <span className="grow">{neue(co.fresh.length)}</span>
        <span className="row" style={{ gap: 6 }}>
          <i className="k-l" />
          lerne ich
        </span>
        <span className="row" style={{ gap: 6 }}>
          <i className="k-n" />
          neu
        </span>
      </div>
      {err && <p className="sm mu">{err}</p>}
      <div className="strip">
        {f.panels.map((p, i) => (
          <div className="panel" key={p.bild}>
            <Bild p={p} spaet={i > 1} />
            {p.blasen.map((b, j) => {
              const id = `${i}-${j}`
              return <Sprechblase key={id} id={id} b={b} f={f} lex={lex} sel={sel} pick={pick} />
            })}
          </div>
        ))}
      </div>
      <button
        className={fertig ? 'sec' : 'main'}
        disabled={fertig}
        onClick={() => {
          void log([{ k: 'read', x: gelesenAls(f.id), kn: co.sure, n: co.n }])
          setFertig(true)
        }}
      >
        {fertig ? 'Gelesen' : 'Fertig gelesen'}
      </button>
      {next && (
        <section className="card">
          <span className="sm mu">Fortsetzung folgt</span>
          <h2 className="hz" lang="zh-CN" style={{ fontSize: 26 }}>
            {next.titel}
          </h2>
          <p>
            Folge {nr + 2}: {next.titelDe}.{' '}
            {ns.offen
              ? next.panels.length
                ? 'Sie ist offen.'
                : 'Kommt bald.'
              : gelesen
                ? `${fehlt(ns.fehlen)}, dann öffnet sie sich.`
                : `Sie öffnet sich, wenn du diese Folge gelesen und danach ${ns.fehlen} Karten wiederholt hast.`}
          </p>
          {ns.offen && next.panels.length > 0 && (
            <button className="main" onClick={() => go({ v: 'comic', c: next.id, from })}>
              Weiterlesen
            </button>
          )}
          {!ns.offen && gelesen && (
            <button className="main" onClick={() => go({ v: 'learn' })}>
              Karten wiederholen
            </button>
          )}
        </section>
      )}
      {sel?.z && (
        <WordSheet
          z={sel.z}
          lex={lex}
          de={f.gloss[sel.z] && schau(sel.z, f, a.d, lex).de}
          s={satz(sel.b)}
          close={() => setSel(null)}
        >
          {a.d.byZ.has(sel.z) && (
            <div className="row links">
              <button
                className="lc sm"
                onClick={() => go({ v: 'word', z: sel.z!, from: { v: 'comic', c, from } })}
              >
                Mehr
              </button>
            </div>
          )}
        </WordSheet>
      )}
      {sel && !sel.z && (
        <section className="sheet" aria-live="polite">
          <div className="row">
            <span className="hz grow" lang="zh-CN" style={{ fontSize: 25, lineHeight: 1.35 }}>
              {satz(sel.b)}
            </span>
            <Say t={satz(sel.b)} />
            <button className="ico" aria-label="Schließen" onClick={() => setSel(null)}>
              <I d={D.close} s={20} />
            </button>
          </div>
          <p className="lc" lang="zh-Latn">
            {satzPinyin(trenne(satz(sel.b), f, a.d, lex, a.st.split), a.d, lex)}
          </p>
          <p style={{ fontSize: 18 }}>{sel.b.uebersetzung}</p>
        </section>
      )}
    </main>
  )
}

const ZACKEN =
  '98.6,50 87.6,57 94.7,67.3 82.6,70.2 86.4,83.2 73.4,81 70.4,91 60.8,88.1 54.3,96.2 46.5,88.3 37,95.5 32.8,84.5 20.6,89 21.8,75.7 8.6,75.6 12.8,64.4 4.6,58.5 10.4,50 4.5,41.5 14.2,36.1 9,24.6 21,23.6 21.9,12.8 32.3,14.5 37.4,5.8 46.5,12 54.3,3.1 60.8,12.2 71.2,7.5 73.1,19.4 85.2,17.9 82.5,29.9 92.7,33.5 89.1,42.7'

function Sprechblase({
  id,
  b,
  f,
  lex,
  sel,
  pick,
}: {
  id: string
  b: Blase
  f: Folge
  lex: Lex | null
  sel: Wahl | null
  pick: (w: Wahl) => void
}) {
  const a = useApp(),
    hier = sel?.id === id,
    ganz = hier && !sel.z,
    pin = a.set.pin
  let n = 0
  return (
    <div
      className={`blase ${b.form}${pin === 'off' ? ' np' : ''}`}
      data-b={id}
      style={{
        left: `${b.x}%`,
        top: `${b.y}%`,
        width: `${b.w}%`,
        height: `${b.h}%`,
        rotate: b.dreh ? `${b.dreh}deg` : undefined,
      }}
    >
      {b.form === 'zacken' && (
        <svg className="form" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polygon points={ZACKEN} vectorEffect="non-scaling-stroke" />
        </svg>
      )}
      {b.form === 'rund' && <span className="form" />}
      {b.zipfel && (
        <svg
          className={`zipfel ${b.zipfel.seite}`}
          viewBox="0 0 34 34"
          aria-hidden="true"
          style={{ '--bei': `${b.zipfel.bei}%` } as CSSProperties}
        >
          <path className="fl" d="M5 0C8 14 12 24 28 32C22 20 22 10 24 0Z" />
          <path className="li" d="M5 2C8 14 12 24 28 32C22 20 22 10 24 2" />
        </svg>
      )}
      <div className="text" lang="zh-CN">
        {b.von && <span className="von">{b.von}</span>}
        {b.zeilen.map((z, k) => {
          const toks = trenne(z, f, a.d, lex, a.st.split),
            py = lesungen(toks, a.d, lex)
          return (
            <div className="zeile" key={k}>
              {toks.map((t, q) => {
                const i = n++
                if (!t.w) return <span key={q}>{t.t}</span>
                const s = status(a.st, t.t),
                  an = hier && sel.i === i
                return (
                  <button
                    key={q}
                    className={`cw ${s}${an ? ' on' : ''}`}
                    aria-pressed={an}
                    onClick={() => pick({ id, b, i, z: t.t })}
                  >
                    {(pin === 'all' || (pin === 'new' && s !== 'known')) && (
                      <i lang="zh-Latn" aria-hidden="true">
                        {py[q]}
                      </i>
                    )}
                    <b>{t.t}</b>
                  </button>
                )
              })}
            </div>
          )
        })}
      </div>
      <button
        className={`deknopf${ganz ? ' on' : ''}`}
        aria-label={`Ganzen Satz übersetzen: ${satz(b)}`}
        aria-pressed={ganz}
        style={{ left: `${b.de.x}%`, top: `${b.de.y}%` }}
        onClick={() => pick({ id, b })}
      >
        <span>DE</span>
      </button>
    </div>
  )
}
