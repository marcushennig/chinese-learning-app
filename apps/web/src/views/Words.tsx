import { useMemo, useState } from 'react'
import { story } from '../services/ai'
import { date, Forget } from '../ui/charts'
import { DAY, f, joinPy, recall, type Err, type Word } from '../logic/core'
import { ExampleList } from '../ui/Examples'
import { LearnBtn, useSearch, WordRow } from './Find'
import { ReadTitle, useLex } from './Read'
import { allTexts } from '../content/texts'
import { Recorder } from '../ui/Recorder'
import { Report } from '../ui/Report'
import { RootCard, RootLine } from '../ui/Roots'
import { log, useApp } from '../services/store'
import { look, status } from '../logic/text'
import { TOPICS_W } from '../content/topics'
import { Write } from '../ui/Write'
import { D, de, ERR, FindBtn, Head, I, mean, Say, type View } from '../ui/ui'

const STEP = 60
export function DictView({ go }: { go: (v: View) => void }) {
  const a = useApp(),
    [q, setQ] = useState(() => sessionStorage.getItem('q') ?? '')
  const { hits, note, err } = useSearch(q)
  const mine = useMemo(
    () =>
      [...a.st.rec]
        .filter(([, c]) => !c.syn)
        .sort((x, y) => y[1].born - x[1].born)
        .slice(0, 30)
        .map(([z]) => a.d.byZ.get(z)!)
        .filter(Boolean),
    [a.st, a.d],
  )
  // Ohne Suche: zuletzt gelernte Wörter oder eine ganze HSK-Stufe
  const [pick, setPick] = useState(() => {
      const [lv, n] = (sessionStorage.getItem('dict') ?? '').split(',').map(Number)
      return { lv: lv || (mine.length ? 0 : 1), n: n || STEP }
    }),
    [tid, setTid] = useState(() => sessionStorage.getItem('topic') ?? ''),
    theme = (id: string) => {
      setTid(id)
      try {
        sessionStorage.setItem('topic', id)
      } catch {
        /* egal */
      }
    },
    choose = (lv: number, n = STEP) => {
      theme('')
      setPick({ lv, n })
      try {
        sessionStorage.setItem('dict', `${lv},${n}`)
      } catch {
        /* egal */
      }
    }
  const level = useMemo(
      () => a.d.words.filter((w) => w.lv === pick.lv).sort((x, y) => x.fr - y.fr),
      [a.d, pick.lv],
    ),
    { lex, err: lexErr } = useLex(),
    topic = TOPICS_W.find((t) => t.id === tid),
    field = useMemo(
      () => topic?.words.map((z): Word => a.d.byZ.get(z) ?? { ...look(z, a.d, lex), fr: 1e6 }) ?? [],
      [topic, a.d, lex, a.evs],
    ),
    fresh = field.filter((w) => status(a.st, w.z) === 'new' && w.de),
    list = q.trim() ? hits : topic ? field : pick.lv ? level.slice(0, pick.n) : mine,
    byLevel = !topic && pick.lv > 0
  return (
    <main className="col wide">
      <Head t="Wörter" find={false} />
      <label className="row field" style={{ background: 'var(--s2)', border: 0 }}>
        <span className="mu">
          <I d={D.find} s={20} />
        </span>
        <input
          aria-label="Wörterbuch durchsuchen"
          placeholder="Zeichen, Pinyin oder Deutsch"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            try {
              sessionStorage.setItem('q', e.target.value)
            } catch {
              /* egal */
            }
          }}
          style={{ flex: 1, minWidth: 0, border: 0, background: 'none', outline: 'none', height: 50 }}
        />
      </label>
      {!q.trim() && (
        <div className="pills" role="group" aria-label="Wörter auswählen">
          {mine.length > 0 && (
            <button aria-pressed={!pick.lv && !topic} onClick={() => choose(0)}>
              Zuletzt gelernt
            </button>
          )}
          {[1, 2, 3, 4, 5, 6, 7].map((n) => (
            <button key={n} aria-pressed={pick.lv === n && !topic} onClick={() => choose(n)}>
              HSK {n === 7 ? '7–9' : n}
            </button>
          ))}
        </div>
      )}
      {!q.trim() && (
        <div className="pills" role="group" aria-label="Thema auswählen">
          {TOPICS_W.map((t) => (
            <button key={t.id} aria-pressed={tid === t.id} onClick={() => theme(tid === t.id ? '' : t.id)}>
              {t.t}
            </button>
          ))}
        </div>
      )}
      {!q.trim() && topic && (
        <div className="between">
          <p className="sm mu">
            {field.length} Wörter, {fresh.length} davon neu für dich
          </p>
          {fresh.length > 0 && (
            <button
              className="sec"
              disabled={!lex && !lexErr} // sonst fehlten Wörter, die nur im großen Wörterbuch stehen
              onClick={() =>
                void log(
                  fresh.map((w) => ({
                    k: 'add' as const,
                    z: w.z,
                    fam: false,
                    ...(a.d.byZ.has(w.z) ? {} : { py: w.py, de: w.de }),
                  })),
                )
              }
            >
              Alle neuen lernen
            </button>
          )}
        </div>
      )}
      {!q.trim() && byLevel && (
        <p className="sm mu">{level.length.toLocaleString('de-DE')} Wörter, die häufigsten zuerst</p>
      )}
      {note && <p className="mu">{note}</p>}
      {q.trim() && err && <p className="sm mu">{err}</p>}
      <div className="list2">
        {list.map((w) => (
          <WordRow
            key={w.z}
            w={w}
            hsk={!!q.trim() || !byLevel}
            onClick={() => go({ v: 'word', z: w.z, from: { v: 'dict' } })}
          />
        ))}
      </div>
      {!q.trim() && byLevel && level.length > pick.n && (
        <button className="sec" onClick={() => choose(pick.lv, pick.n + STEP)}>
          Mehr anzeigen
        </button>
      )}
    </main>
  )
}

export function WordView({ z, from, go }: { z: string; from: View; go: (v: View) => void }) {
  const a = useApp(),
    w = a.d.byZ.get(z),
    c = a.st.rec.get(z),
    k = [...z].length === 1 ? a.st.skill.get(z) : undefined,
    now = Date.now(),
    { lex } = useLex(),
    x = look(z, a.d, lex)
  const t = c?.last_review ? (now - +c.last_review) / DAY : 0,
    r = recall(c, now),
    S2 = c ? f.next(c, new Date(now), 3).card.stability : 0
  const inW = a.d.words
    .filter((q) => q.z !== z && q.z.includes(z))
    .sort((x, y) => x.fr - y.fr)
    .slice(0, 5)
  const here: View = { v: 'word', z, from },
    paused = a.st.paused.has(z),
    fam = a.st.fam.has(z),
    wait = a.st.added.includes(z) && !paused
  const conf = [...a.st.conf]
    .filter(([p]) => p.includes(z))
    .map(([p, n]) => [[...p].find((x) => x !== z)!, n] as const)
  return (
    <main className="col wide">
      <header className="row" style={{ gap: 4 }}>
        <button className="ico" style={{ marginLeft: -12 }} aria-label="Zurück" onClick={() => go(from)}>
          <I d={D.back} />
        </button>
        <span className="sm mu grow">
          {!w
            ? x.de
              ? 'nicht im HSK-Wortschatz'
              : 'nur Teil von Wörtern'
            : w.lv
              ? `HSK ${w.lv === 7 ? '7–9' : w.lv}, Häufigkeit Platz ${w.fr.toLocaleString('de-DE')}`
              : 'eigenes Wort'}
        </span>
        <FindBtn className="narrow-only" />
      </header>
      <section className="row">
        <h1 className="hz" style={{ fontSize: [...z].length > 2 ? 52 : 80, fontWeight: 500 }}>
          {z}
        </h1>
        <div className="grow">
          <div className="row" style={{ fontSize: 24, fontWeight: 500, gap: 4 }}>
            {joinPy(x.py)}
            <Say t={z} />
          </div>
          <div>{a.set.en ? x.en : x.de}</div>
        </div>
      </section>
      <div className="cols word">
        <div className="colstack">
          {[...z].length === 1 && (
            <RootCard
              z={z}
              open={(c) =>
                a.d.charPy.has(c) || a.d.byZ.has(c) ? () => go({ v: 'word', z: c, from: here }) : undefined
              }
            />
          )}
          {[...z].length === 1 && <Write z={z} />}
          {[...z].length > 1 && (
            <section>
              <h2>Zeichen</h2>
              {[...z].map((ch, i) => (
                <button key={i} className="item" onClick={() => go({ v: 'word', z: ch, from: here })}>
                  <span className="hz" style={{ fontSize: 24, minWidth: 50 }}>
                    {ch}
                  </span>
                  <span className="grow">
                    {x.py.split(' ')[i]}
                    <span className="sm mu" style={{ display: 'block' }}>
                      {look(ch, a.d, lex)[a.set.en ? 'en' : 'de']}
                    </span>
                    <RootLine z={ch} />
                  </span>
                </button>
              ))}
            </section>
          )}
          {w && (
            <section className="stack">
              <h2>Beispiele</h2>
              <ExampleList w={w} link />
            </section>
          )}
          {inW.length > 0 && (
            <section>
              <h2>In Wörtern</h2>
              {inW.map((q) => (
                <button key={q.z} className="item" onClick={() => go({ v: 'word', z: q.z, from: here })}>
                  <span className="hz" style={{ fontSize: 23, minWidth: 80 }}>
                    {q.z}
                  </span>
                  <span className="grow">
                    {joinPy(q.py)}
                    <span className="sm mu" style={{ display: 'block' }}>
                      {mean(q, a.set.en)}
                    </span>
                  </span>
                </button>
              ))}
            </section>
          )}
        </div>
        <div className="colstack">
          {c?.last_review ? (
            <section className="card">
              <div>
                <h2>{c.ok ? `Heute weißt du es zu ${Math.round(r * 100)} %` : 'Zuletzt nicht gewusst'}</h2>
                <div className="sm mu">
                  {+c.due <= now ? 'Jetzt fällig' : `Fällig am ${date(+c.due)}`}, S = {de(c.stability)} Tage
                  {c.syn ? ' (aus der Einstufung geschätzt)' : ''}
                </div>
              </div>
              {c.ok && <Forget t={t} S={c.stability} S2={S2} now={now} />}
            </section>
          ) : (
            (w || x.de) &&
            (wait ? (
              <button className="main" disabled>
                Vorgemerkt, kommt bald dran
              </button>
            ) : (
              <LearnBtn w={x} />
            ))
          )}
          {w && (
            <section className="stack">
              <div className="row">
                <button
                  className="sec grow"
                  aria-pressed={fam}
                  onClick={() =>
                    void log([fam || c || wait ? { k: 'mark', z, fam: !fam } : { k: 'add', z, fam: true }])
                  }
                >
                  {fam ? 'Kein Familienwort mehr' : 'Familienwort'}
                </button>
                {(c || wait || paused) && (
                  <button
                    className="sec grow"
                    aria-pressed={paused}
                    onClick={() => void log([{ k: 'mark', z, pause: !paused }])}
                  >
                    {paused ? 'Fortsetzen' : 'Pausieren'}
                  </button>
                )}
              </div>
              {fam && !paused && <span className="sm mu">Als Familienwort markiert, kommt öfter dran.</span>}
              {paused && <span className="sm mu">Pausiert, kommt in keiner Lerneinheit vor.</span>}
            </section>
          )}
          {k && k.n > 0 && (
            <section className="card">
              <div className="between">
                <h2>
                  {k.hist.length === 1 ? 'Deine letzte Antwort' : `Deine letzten ${k.hist.length} Antworten`}
                </h2>
                <span className="mono sm">{k.n} gesamt</span>
              </div>
              <div className="row" style={{ gap: 6, alignItems: 'flex-end', height: 24 }}>
                {k.hist.map((h, i) => (
                  <span
                    key={i}
                    title={['richtig', 'langsam', 'falsch'][h]}
                    style={{
                      flex: 1,
                      maxWidth: 48,
                      borderRadius: 3,
                      height: [8, 15, 24][h],
                      background: ['var(--mu)', 'var(--learn)', 'var(--err)'][h],
                    }}
                  />
                ))}
              </div>
              <div className="sm mu">hoch: falsch, mittel: langsam, niedrig: richtig</div>
              {(['m', 's', 'c'] as Err[])
                .filter((e) => k[e] >= 0.005)
                .map((e) => (
                  <div key={e} className="row sm">
                    <span style={{ width: 100 }}>{ERR[e]}</span>
                    <div className="bar e grow">
                      <i style={{ width: `${k[e] * 100}%` }} />
                    </div>
                    <span className="mono">{de(k[e], 2)}</span>
                  </div>
                ))}
              {conf.map(([o, n]) => (
                <button
                  key={o}
                  className="sm lc"
                  style={{ textAlign: 'left', minHeight: 40 }}
                  onClick={() => go({ v: 'word', z: o, from: here })}
                >
                  {n}-mal mit {o} ({a.d.charPy.get(o)}) verwechselt
                </button>
              ))}
            </section>
          )}
          <section className="stack">
            <h2>Aussprache üben</h2>
            <Recorder />
          </section>
          <Mini z={z} go={go} here={here} />
          <Report z={z} />
        </div>
      </div>
    </main>
  )
}

/** Texte zu einem Zeichen: vorhandene Geschichten, sonst ein kurzer KI-Text. */
function Mini({ z, go, here }: { z: string; go: (v: View) => void; here: View }) {
  const a = useApp(),
    { lex } = useLex(),
    [msg, setMsg] = useState(''),
    hit = allTexts(a.st.texts)
      .filter((t) => t.body.includes(z))
      .slice(0, 3)
  const make = async () => {
    setMsg('Mini-Text wird geschrieben …')
    try {
      const s = await story(a.d, a.st, lex, { focus: [...z].slice(0, 4), mini: true }),
        x = `t${Date.now().toString(36)}`
      await log([
        {
          k: 'text',
          x,
          title: s.titleDe ? `${s.title} | ${s.titleDe}` : s.title,
          body: s.zh.join('\n'),
          src: 'ai',
          ...(s.de.length ? { de: s.de.join('\n') } : {}),
        },
      ])
      go({ v: 'text', x, from: here })
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Nicht verfügbar')
    }
  }
  return (
    <section>
      <h2>In Texten</h2>
      {hit.map((t) => (
        <button key={t.x} className="item" onClick={() => go({ v: 'text', x: t.x, from: here })}>
          <span className="grow" style={{ fontSize: 19 }}>
            <ReadTitle text={t.title} lex={lex} />
          </span>
          <span className="sm mu">{t.sub}</span>
        </button>
      ))}
      <button
        className="sec"
        style={{ width: '100%', marginTop: 10 }}
        disabled={msg.endsWith('…')}
        onClick={() => void make()}
      >
        Mini-Text mit {z} schreiben
      </button>
      {msg && (
        <p className="sm mu" role="status">
          {msg}
        </p>
      )}
    </section>
  )
}
