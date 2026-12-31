import { useMemo, useState } from 'react'
import { story } from './ai'
import { date, Forget } from './charts'
import { DAY, f, joinPy, plain, recall, strip, type Err } from './core'
import parts from './data/parts.json'
import { allTexts, ReadTitle, useLex } from './Read'
import { log, useApp } from './store'
import { readingTokens } from './text'
import { D, de, ERR, Head, I, mean, Ruby, Say, type View } from './ui'

export function DictView({ go }: { go: (v: View) => void }) {
  const a = useApp(),
    [q, setQ] = useState(() => sessionStorage.getItem('q') ?? '')
  const hits = useMemo(() => {
    const s = q.trim().toLowerCase(),
      p = plain(s).replace(/[\s'’]/g, '')
    if (!s) return []
    const han = /[\u4e00-\u9fff]/.test(s)
    return a.d.words
      .map((w) => {
        if (han)
          return {
            w,
            r: w.z === s ? 0 : w.z.startsWith(s) ? 1 : w.z.includes(s) ? 2 : s.includes(w.z) ? 3 : 9,
          }
        const wp = plain(w.py).replace(/ /g, ''),
          g = `${w.de}; ${w.en}`.toLowerCase(),
          words = g.split(/[^a-zäöüß]+/)
        return {
          w,
          r:
            wp === p
              ? 0
              : words[0] === s
                ? 0.5
                : words.includes(s)
                  ? 1
                  : p && wp.startsWith(p)
                    ? 2
                    : s.length > 2 && g.includes(s)
                      ? 3
                      : 9,
        }
      })
      .filter((x) => x.r < 9)
      .sort((x, y) => x.r - y.r || x.w.fr - y.w.fr)
      .slice(0, 50)
      .map((x) => x.w)
  }, [q, a.d])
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
  const list = q.trim() ? hits : mine
  return (
    <main className="col">
      <Head t="Wörter" />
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
      {!q.trim() && <h2>{mine.length ? 'Zuletzt gelernt' : 'Rund 10.000 Wörter aus HSK 1 bis 9'}</h2>}
      {q.trim() && !hits.length && (
        <p className="mu">Nichts gefunden. Das Wörterbuch enthält nur den HSK-Wortschatz.</p>
      )}
      <div>
        {list.map((w) => (
          <button key={w.z} className="item" onClick={() => go({ v: 'word', z: w.z, from: { v: 'dict' } })}>
            <span className="hz" style={{ fontSize: 24, minWidth: 76 }}>
              {w.z}
            </span>
            <span className="grow">
              {joinPy(w.py)}
              <span
                className="sm mu"
                style={{
                  display: 'block',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {mean(w, a.set.en)}
              </span>
            </span>
            <span className="sm mu">{w.lv ? `HSK ${w.lv === 7 ? '7–9' : w.lv}` : 'eigenes Wort'}</span>
          </button>
        ))}
      </div>
    </main>
  )
}

export function WordView({ z, from, go }: { z: string; from: View; go: (v: View) => void }) {
  const a = useApp(),
    { lex } = useLex(),
    w = a.d.byZ.get(z),
    c = a.st.rec.get(z),
    k = [...z].length === 1 ? a.st.skill.get(z) : undefined,
    now = Date.now()
  const t = c?.last_review ? (now - +c.last_review) / DAY : 0,
    r = recall(c, now),
    S2 = c ? f.next(c, new Date(now), 3).card.stability : 0
  const inW = a.d.words
      .filter((q) => q.z !== z && q.z.includes(z))
      .sort((x, y) => x.fr - y.fr)
      .slice(0, 5),
    ss = a.d.sents.filter((s) => s.zh.includes(z)).slice(0, 2),
    ph = a.d.phrases
      .filter(
        (p, i, l) =>
          p[0].includes(z) && strip(p[0]) !== z && l.findIndex((q) => strip(q[0]) === strip(p[0])) === i,
      )
      .slice(0, 3)
  const here: View = { v: 'word', z, from },
    paused = a.st.paused.has(z),
    fam = a.st.fam.has(z),
    wait = a.st.added.includes(z) && !paused
  const pr = [...z].length === 1 ? (parts as unknown as Record<string, [string, string]>)[z] : undefined,
    pt =
      pr &&
      (pr[0]
        ? [
            [pr[0], 'Klang'],
            [pr[1], 'Bedeutung'],
          ]
        : [...pr[1]].map((x) => [x, 'Teil']))
  const conf = [...a.st.conf]
    .filter(([p]) => p.includes(z))
    .map(([p, n]) => [[...p].find((x) => x !== z)!, n] as const)
  return (
    <main className="col">
      <header className="row" style={{ gap: 4 }}>
        <button className="ico" style={{ marginLeft: -12 }} aria-label="Zurück" onClick={() => go(from)}>
          <I d={D.back} />
        </button>
        <span className="sm mu">
          {!w
            ? 'nur Teil von Wörtern'
            : w.lv
              ? `HSK ${w.lv === 7 ? '7–9' : w.lv}, Häufigkeit Platz ${w.fr.toLocaleString('de-DE')}`
              : 'eigenes Wort'}
        </span>
      </header>
      <section className="row">
        <h1 className="hz" style={{ fontSize: [...z].length > 2 ? 52 : 80, fontWeight: 500 }}>
          {z}
        </h1>
        <div className="grow">
          <div style={{ fontSize: 24, fontWeight: 500 }}>{joinPy(w?.py ?? a.d.charPy.get(z) ?? '')}</div>
          <div>{w ? mean(w, a.set.en) : ''}</div>
        </div>
        <Say t={z} />
      </section>
      {c?.last_review ? (
        <section className="card">
          <div>
            <h2>{c.ok ? `Heute weißt du es zu ${Math.round(r * 100)} %` : 'Zuletzt nicht gewusst'}</h2>
            <div className="sm mu">
              {+c.due <= now ? 'Jetzt fällig' : `Fällig am ${date(+c.due)}`}, S = {de(c.stability)} Tage
              {c.syn ? ' (aus der Einstufung geschätzt)' : ''}
            </div>
          </div>
          {c.ok && (
            <>
              <Forget t={t} S={c.stability} S2={S2} now={now} />
              <div className="sm mu">Gestrichelt: wenn du es heute richtig hast</div>
            </>
          )}
        </section>
      ) : (
        w && (
          <div className="stack">
            <button className="main" disabled={wait} onClick={() => void log([{ k: 'add', z, fam: false }])}>
              {wait ? 'Kommt als Nächstes dran' : 'Lernen'}
            </button>
          </div>
        )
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
            <h2>Deine letzten {k.hist.length} Antworten</h2>
            <span className="mono sm">{k.n} gesamt</span>
          </div>
          <div className="row" style={{ gap: 6, alignItems: 'flex-end', height: 24 }}>
            {k.hist.map((h, i) => (
              <span
                key={i}
                title={['richtig', 'langsam', 'falsch'][h]}
                style={{
                  flex: 1,
                  borderRadius: 3,
                  height: [8, 15, 24][h],
                  background: ['var(--mu)', 'var(--learn)', 'var(--err)'][h],
                }}
              />
            ))}
          </div>
          <div className="sm mu">hoch: falsch, mittel: langsam, niedrig: richtig</div>
          {(['m', 's', 'c'] as Err[]).map((e) => (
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
      {pt && (
        <section className="stack">
          <h2>Bausteine</h2>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))' }}>
            {pt.map(([c0, role]) => (
              <div key={c0 + role} className="card row" style={{ flexDirection: 'row', padding: '8px 14px' }}>
                <span className="hz" style={{ fontSize: 30 }}>
                  {c0}
                </span>
                <span className="sm">
                  {role}
                  <span className="mu" style={{ display: 'block' }}>
                    {role === 'Klang'
                      ? (a.d.charPy.get(c0) ?? '')
                      : a.d.byZ.get(c0)
                        ? mean(a.d.byZ.get(c0)!, a.set.en).split(/[;,]/)[0]
                        : ''}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
      {[...z].length > 1 && (
        <section>
          <h2>Zeichen</h2>
          {[...z].map((ch, i) => (
            <button key={i} className="item" onClick={() => go({ v: 'word', z: ch, from: here })}>
              <span className="hz" style={{ fontSize: 24, minWidth: 50 }}>
                {ch}
              </span>
              <span className="grow">
                {w?.py.split(' ')[i]}
                <span className="sm mu" style={{ display: 'block' }}>
                  {a.d.byZ.get(ch) ? mean(a.d.byZ.get(ch)!, a.set.en) : ''}
                </span>
              </span>
            </button>
          ))}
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
      <Mini z={z} go={go} here={here} />
      {(ss.length > 0 || ph.length > 0) && (
        <section className="stack">
          <h2>Beispiele</h2>
          {ss.map((s) => (
            <div key={s.zh}>
              <div className="row">
                <span className="grow">
                  <Ruby toks={s.toks} />
                </span>
                <Say t={s.zh} />
              </div>
              <div className="sm mu">{s.de}</div>
            </div>
          ))}
          {ph.map(([p, g]) => (
            <div key={p}>
              <Ruby toks={readingTokens(p, a.d, lex)} />
              <div className="sm mu">{g}</div>
            </div>
          ))}
        </section>
      )}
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
