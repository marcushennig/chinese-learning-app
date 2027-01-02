import { useState } from 'react'
import { Calib, date, Hist, LevelChart } from '../ui/charts'
import { charRecall, DAY, dayOf, problems, type Err } from '../logic/core'
import { etaText, Steps, useLevel } from '../ui/level'
import { Ranking } from './Ranking'
import { exportCsv, useApp } from '../services/store'
import { de, ERR, Head, lvl, Seg, type View } from '../ui/ui'

export function Stats({ from, go }: { from?: View; go: (v: View) => void }) {
  const a = useApp(),
    { l, fc } = useLevel(),
    [min, setMin] = useState(a.set.minutes),
    pr = problems(a.st),
    e = a.st.errs,
    tot = e.m + e.s + e.c,
    back = from && (() => go(from))
  const med = [...a.st.ms].sort((x, y) => x - y)[Math.floor(a.st.ms.length / 2)],
    k = min / a.set.minutes,
    lim = l.ch.p <= l.wo.p ? 'Zeichen' : 'Wörter'
  const secure = [...charRecall(a.st, Date.now()).values()].filter((r) => r >= 0.8).length,
    kept = a.st.calib.length ? a.st.calib.filter((p) => p.ok).length / a.st.calib.length : null
  if (!a.st.placed)
    return (
      <main className="col">
        <Head t="Statistik" back={back} />
        <p className="mu">
          Nach der Einstufung siehst du hier deinen Stand, deine Vergessenskurve und deine Problemzeichen.
        </p>
        <button className="main" onClick={() => go({ v: 'place' })}>
          {a.st.rated.size ? 'Einstufung fortsetzen' : 'Einstufung starten'}
        </button>
      </main>
    )
  const lvName = l.next === 7 ? '7–9' : String(l.next)
  return (
    <main className="col wide">
      <Head t="Statistik" back={back} sub={`${a.st.n} Antworten an ${a.st.days.size} Tagen`} />
      <div className="kpis">
        <div>
          <b>{secure}</b>
          <span>Zeichen sicher</span>
        </div>
        <div>
          <b>{kept === null ? '–' : `${Math.round(kept * 100)} %`}</b>
          <span>
            behalten
            {kept !== null && a.st.calib.length > 9
              ? ` ± ${Math.max(1, Math.round(100 * Math.sqrt((kept * (1 - kept)) / a.st.calib.length)))}`
              : ''}
          </span>
        </div>
        <div>
          <b>{med ? `${de(med / 1000)} s` : '–'}</b>
          <span>Antwortzeit (Median)</span>
        </div>
      </div>
      <div className="masonry">
        <section className="card">
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <span
              className="mono"
              style={{ fontSize: 60, lineHeight: 1, fontWeight: 500, letterSpacing: -3 }}
            >
              {lvl(l.score)}
            </span>
            <span>
              {l.L ? `HSK ${l.L} erreicht` : 'Auf dem Weg zu HSK 1'}
              <span className="sm mu" style={{ display: 'block' }}>
                {Math.round((l.score - l.L) * 100)} % des Wegs zu HSK {lvName}
              </span>
            </span>
          </div>
          <Steps l={l} />
          {(
            [
              ['Zeichen', l.ch],
              ['Wörter', l.wo],
            ] as const
          ).map(([n, q]) => (
            <div key={n} className="stack" style={{ gap: 5 }}>
              <div className="between">
                <span>
                  {n}
                  {n === lim && <span className="sm lc"> bremst gerade</span>}
                </span>
                <span className="mono">{lvl(l.L + Math.min(q.p, 0.999))}</span>
              </div>
              <div className="bar">
                <i style={{ width: `${q.p * 100}%` }} />
              </div>
              <span className="sm mu">
                {Math.round(q.have)} von {Math.round(q.need)} nötigen aus HSK {lvName}
              </span>
            </div>
          ))}
        </section>
        <Ranking />
        <section className="card">
          <div>
            <h2>
              {fc.eta
                ? `${etaText(l, fc, k)}, ± ${Math.max(1, Math.round(fc.eta.sig / k))} Tage`
                : 'Zeit bis zur nächsten Stufe'}
            </h2>
            <p className="sm mu">
              {fc.eta
                ? `${Math.round(fc.eta.days / k)} Tage bei ${de(fc.eta.rate * k)} ± ${de(fc.eta.srate * k)} ${fc.eta.unit} am Tag`
                : fc.readyDay
                  ? `Die App braucht 14 Tage Daten. Die Prognose erscheint am ${date(fc.readyDay * DAY).replace(/\.$/, '')}.`
                  : 'Dein Stand wächst gerade nicht. Mit ein paar Lerntagen erscheint wieder eine Prognose.'}
            </p>
          </div>
          <LevelChart
            fc={fc.eta ? { ...fc, eta: { ...fc.eta, days: fc.eta.days / k, sig: fc.eta.sig / k } } : fc}
            today={dayOf(Date.now())}
            target={l.next}
          />
          {fc.eta && (
            <>
              <div className="sm mu">Wenn du täglich so lange lernst:</div>
              <Seg
                v={min}
                set={setMin}
                o={[
                  [15, '15 min'],
                  [25, '25 min'],
                  [40, '40 min'],
                ]}
              />
            </>
          )}
        </section>
        <section className="card">
          <div>
            <h2>Vergessenskurve</h2>
            <p className="sm mu">Punkte: deine Quote mit 1σ. Linie: Modell des Lernalgorithmus.</p>
          </div>
          <Calib st={a.st} />
        </section>
        {tot > 0 && (
          <section className="card">
            <h2>Woran es scheitert</h2>
            {(['m', 's', 'c'] as Err[])
              .sort((x, y) => e[y] - e[x])
              .map((x) => (
                <div key={x} className="row">
                  <span style={{ width: 108 }}>{ERR[x]}</span>
                  <div className="bar e grow" style={{ height: 12 }}>
                    <i style={{ width: `${(e[x] / Math.max(e.m, e.s, e.c)) * 100}%` }} />
                  </div>
                  <span className="mono sm" style={{ width: 44, textAlign: 'right' }}>
                    {Math.round((e[x] / tot) * 100)} %
                  </span>
                </div>
              ))}
          </section>
        )}
        <section className="card">
          <div>
            <h2>Problemzeichen</h2>
            <p className="sm mu">
              {pr.length
                ? 'Fehlerwert von 0 bis 1, n: Antworten'
                : 'Keine. Ein Zeichen erscheint hier ab Fehlerwert 0,4 und vier Antworten.'}
            </p>
          </div>
          {pr.length > 0 && (
            <table>
              <thead>
                <tr>
                  <th>Zeichen</th>
                  <th>Fehlerart</th>
                  <th className="r">Wert</th>
                  <th className="r">n</th>
                </tr>
              </thead>
              <tbody>
                {pr.slice(0, 15).map((p) => (
                  <tr key={p.z}>
                    <td>
                      <button
                        className="hz"
                        style={{ fontSize: 22, minHeight: 40 }}
                        onClick={() => go({ v: 'word', z: p.z, from: { v: 'stats', from } })}
                      >
                        {p.z}
                      </button>{' '}
                      <span className="sm mu">{a.d.charPy.get(p.z)}</span>
                    </td>
                    <td>{ERR[p.e]}</td>
                    <td className="r mono">{de(p.v, 2)}</td>
                    <td className="r mono">{p.n}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        {a.st.tones.size > 0 && (
          <section className="card">
            <div>
              <h2>Töne hören</h2>
              <p className="sm mu">So oft hast du den Ton richtig erkannt.</p>
            </div>
            {['1', '2', '3', '4']
              .flatMap((t) => (a.st.tones.has(t) ? [[t, a.st.tones.get(t)!] as const] : []))
              .map(([t, x]) => (
                <div key={t} className="row">
                  <span style={{ width: 60 }}>{t}. Ton</span>
                  <div className="bar grow">
                    <i style={{ width: `${(x.ok / x.n) * 100}%` }} />
                  </div>
                  <span className="mono sm" style={{ width: 84, textAlign: 'right' }}>
                    {x.ok} von {x.n}
                  </span>
                </div>
              ))}
          </section>
        )}
        {a.st.reads.length > 0 && (
          <section className="card">
            <div>
              <h2>Lesen</h2>
              <p className="sm mu">
                {a.st.reads.length} Texte, {a.st.reads.reduce((q, x) => q + x.n, 0).toLocaleString('de-DE')}{' '}
                Wörter. Anteil bekannter Wörter je Text:
              </p>
            </div>
            <div className="row" style={{ gap: 5, alignItems: 'flex-end', height: 90 }}>
              {a.st.reads.slice(-14).map((x, i) => (
                <span
                  key={i}
                  title={`${Math.round(x.kn * 100)} %`}
                  style={{
                    flex: 1,
                    height: `${Math.max(4, x.kn * 100)}%`,
                    background: 'var(--acc)',
                    borderRadius: 3,
                  }}
                />
              ))}
            </div>
            <div className="between sm mu">
              <span>früher</span>
              <span className="mono">zuletzt {Math.round(a.st.reads.at(-1)!.kn * 100)} %</span>
            </div>
          </section>
        )}
        {a.st.ms.length > 4 && (
          <section className="card">
            <div>
              <h2>Antwortzeit</h2>
              <p className="sm mu">Sekunden bis zum Aufdecken. Ab 8 s zählt eine Antwort als langsam.</p>
            </div>
            <Hist ms={a.st.ms} />
          </section>
        )}
      </div>
      <button className="sec" onClick={() => void exportCsv().catch(() => {})}>
        Alle Antworten als CSV
      </button>
    </main>
  )
}
