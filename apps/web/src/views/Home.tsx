import { useMemo, useState } from 'react'
import { Backup } from './Backup'
import { date } from '../ui/charts'
import { catchUp, charRecall, DAY, dayOf, problems, queue, sessionCap, streak } from '../logic/core'
import { useSuggest } from './Gram'
import { etaText, Steps, useLevel } from '../ui/level'
import { Avatar } from './Profile'
import { allTexts } from '../content/texts'
import { useLex } from './Read'
import { dropBox, pendingBox } from '../services/spot'
import { DEMO, loadSample, log, useApp } from '../services/store'
import { boxView, type View } from '../logic/spot'
import { cover, segment } from '../logic/text'
import { D, ERR, Head, lvl, type Go } from '../ui/ui'

const Row = ({ z, py, t, s }: { z: string; py: string; t: string; s: string }) => (
  <div className="item">
    <span className="hz lc" style={{ fontSize: 28 }}>
      <ruby>
        {z}
        <rt>{py}</rt>
      </ruby>
    </span>
    <span className="grow">
      <b style={{ fontWeight: 500 }}>{t}</b>
      <span className="sm mu" style={{ display: 'block' }}>
        {s}
      </span>
    </span>
  </div>
)
const WHAT: Record<string, string> = {
  learn: 'Lerneinheit',
  quiz: 'HSK-Test',
  'drill:say': 'Auf Chinesisch sagen',
  'drill:tone': 'Töne hören',
  'drill:pair': 'Ähnliche Zeichen',
}
/** Nächster Lesetext: ungelesen, mit den wenigsten neuen Wörtern. */
export function usePick() {
  const a = useApp(),
    { lex } = useLex()
  return useMemo(() => {
    const last = new Map(a.st.reads.map((r) => [r.x, r.t]))
    return allTexts(a.st.texts)
      .filter((t) => t.body.length < 700)
      .map((t) => ({ t, c: cover(segment(t.body, a.d, lex, a.st.split), a.st) }))
      .sort(
        (x, y) => (last.get(x.t.x) ?? 0) - (last.get(y.t.x) ?? 0) || x.c.fresh.length - y.c.fresh.length,
      )[0]
  }, [a.evs, lex])
}
export function Home({ go }: { go: Go }) {
  const a = useApp(),
    q = useMemo(() => queue(a.st, a.d, a.set, Date.now()), [a.st, a.d, a.set]),
    { l, fc } = useLevel()
  const pick = usePick(),
    gram = useSuggest().due
  const today = a.st.days.get(dayOf(Date.now())) ?? 0,
    pr = problems(a.st).slice(0, 3),
    row = streak(a.st, Date.now()),
    behind = q.due - Math.min(q.due, sessionCap(a.set)),
    back = useMemo(() => (behind > 0 ? catchUp(a.st, a.d, a.set, Date.now()) : 0), [behind, a.st, a.d, a.set])
  const secure = useMemo(
    () => [...charRecall(a.st, Date.now()).values()].filter((r) => r >= 0.8).length,
    [a.st],
  )
  const [box, setBox] = useState(pendingBox),
    fresh = (v: View) => {
      dropBox()
      go(v)
    }
  if (!a.st.placed)
    return (
      <main className="col">
        <Head
          t="Willkommen"
          right={
            <button
              className="ico mu narrow-only"
              style={{ marginRight: -10 }}
              aria-label="Einstellungen"
              onClick={() => go({ v: 'more' })}
            >
              <Avatar s={34} icon={D.cog} />
            </button>
          }
        />
        <p>
          Zuerst findet die App heraus, welche Zeichen du noch kennst. Du siehst je 30 Zeichen und tippst nur
          die an, die du nicht sicher kennst.
        </p>
        <p className="mu sm">
          Dauer etwa 7 Minuten. Jede Seite wird gespeichert, du kannst später weitermachen.
        </p>
        <button className="main" onClick={() => go({ v: 'place' })}>
          {a.st.rated.size ? 'Einstufung fortsetzen' : 'Einstufung starten'}
        </button>
        <button className="sec" onClick={() => void log([{ k: 'done' }])}>
          Ohne Einstufung bei null beginnen
        </button>
        {DEMO && (
          <button className="sec" onClick={() => void loadSample()}>
            Mit Beispieldaten ausprobieren
          </button>
        )}
        <Backup />
      </main>
    )
  return (
    <main className="col wide">
      <Head
        t="Heute"
        sub={new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}
        right={
          <button
            className="ico mu narrow-only"
            style={{ marginRight: -10 }}
            aria-label="Einstellungen"
            onClick={() => go({ v: 'more' })}
          >
            <Avatar s={34} icon={D.cog} />
          </button>
        }
      />
      <div className="cols">
        <div className="colstack">
          {box && (
            <section className="card">
              <div>
                <h2>Angefangene Übung</h2>
                <p className="sm mu">
                  {WHAT[box.key]}, begonnen am{' '}
                  {new Date(box.t0).toLocaleString('de-DE', {
                    weekday: 'long',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
              <div className="row">
                <button
                  className="sec grow"
                  onClick={() => {
                    dropBox()
                    setBox(null)
                  }}
                >
                  Verwerfen
                </button>
                <button className="sec grow" onClick={() => go(boxView(box.key)!)}>
                  Fortsetzen
                </button>
              </div>
            </section>
          )}
          <section className="card">
            <div className="between">
              <h2>Deine Lerneinheit</h2>
              <span className="mono sm mu">{a.set.minutes} min</span>
            </div>
            <Row
              z="认"
              py="rèn"
              t="Erkennen"
              s={`${q.cards.length} Wörter${q.neu ? `, davon ${q.neu} neu` : ''}`}
            />
            <Row
              z={gram ? '语' : '听'}
              py={gram ? 'yǔ' : 'tīng'}
              t={gram ? 'Grammatik' : 'Tippen nach Gehör'}
              s={gram ? (a.st.gram.has(gram) ? 'Wiederholung' : 'Neue Lektion') : `${q.sents.length} Sätze`}
            />
            {q.says.length > 0 && (
              <Row
                z="说"
                py="shuō"
                t="Auf Chinesisch sagen"
                s={`${q.says.length} ${q.says.length === 1 ? 'Wort' : 'Wörter'} vom Deutschen aus`}
              />
            )}
            {pick && (
              <Row
                z="读"
                py="dú"
                t="Lesen"
                s={`${pick.t.sub || pick.t.title}, ${pick.c.fresh.length} ${pick.c.fresh.length === 1 ? 'neues Wort' : 'neue Wörter'}`}
              />
            )}
            <button className="main" onClick={() => fresh({ v: 'learn' })}>
              {today ? 'Weiterlernen' : 'Jetzt lernen'}
            </button>
            {behind > 0 && (
              <p className="sm mu">
                {behind} weitere Wörter warten. Das ist kein Problem: Die App holt zuerst die wichtigsten.{' '}
                {back === null
                  ? 'Mit mehr Zeit am Tag wird der Rückstand kleiner.'
                  : `Mit einer Lerneinheit am Tag bist du etwa am ${date(Date.now() + back * DAY)} wieder auf dem Laufenden.`}
              </p>
            )}
          </section>
          <section className="card" aria-label="Tagesziel">
            <div className="between">
              <h2>{today >= a.set.goal ? 'Tagesziel geschafft' : 'Tagesziel'}</h2>
              <span className="mono sm">
                {today} / {a.set.goal}
              </span>
            </div>
            <div className="bar">
              <i style={{ width: `${Math.min(1, today / a.set.goal) * 100}%` }} />
            </div>
            <span className="sm mu">
              {row > 1
                ? `${row} Tage in Folge${today ? '' : '. Lerne heute, damit es weitergeht.'}`
                : row === 1
                  ? today
                    ? 'Der erste Tag. Morgen wird eine Serie daraus.'
                    : 'Gestern gelernt. Heute wird eine Serie daraus.'
                  : 'Antworten zählen für dein Tagesziel.'}
            </span>
          </section>
          <section className="stack">
            <h2>Extra üben</h2>
            <div className="tiles drills">
              {(
                [
                  ['tone', '听', 'Töne hören'],
                  ['say', '说', 'Auf Chinesisch sagen'],
                  ['pair', '买卖', 'Ähnliche Zeichen'],
                ] as const
              ).map(([d, z, t]) => (
                <button key={d} onClick={() => fresh({ v: 'drill', d })}>
                  <span className="hz lc" style={{ fontSize: 26 }} aria-hidden="true">
                    {z}
                  </span>
                  <span className="sm" style={{ display: 'block' }}>
                    {t}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
        <div className="colstack">
          {pr.length > 0 && (
            <section className="stack">
              <h2>Deine Problemzeichen</h2>
              <div className="tiles">
                {pr.map((p) => (
                  <button key={p.z} onClick={() => go({ v: 'word', z: p.z, from: { v: 'home' } })}>
                    <span className="hz" style={{ fontSize: 30 }}>
                      <ruby>
                        {p.z}
                        <rt>{a.d.charPy.get(p.z)}</rt>
                      </ruby>
                    </span>
                    <span className="sm mu" style={{ display: 'block' }}>
                      {ERR[p.e]}
                    </span>
                    <div className="bar e" style={{ height: 5, marginTop: 4 }}>
                      <i style={{ width: `${p.v * 100}%` }} />
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
          <button
            className="card"
            style={{ textAlign: 'left' }}
            onClick={() => go({ v: 'stats', from: { v: 'home' } })}
          >
            <span className="row" style={{ alignItems: 'baseline', width: '100%' }}>
              <b style={{ fontWeight: 600 }}>HSK</b>
              <span className="mono" style={{ fontSize: 24, fontWeight: 500 }}>
                {lvl(l.score)}
              </span>
              <span className="sm mu" style={{ marginLeft: 'auto' }}>
                {etaText(l, fc)}
              </span>
            </span>
            <div style={{ width: '100%' }}>
              <Steps l={l} />
            </div>
          </button>
          <div className="sm mu">{secure} Zeichen sitzen sicher</div>
          <Backup />
        </div>
      </div>
    </main>
  )
}
