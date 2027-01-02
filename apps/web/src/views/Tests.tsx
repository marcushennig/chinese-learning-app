// Tab „Test“: starten, letztes Ergebnis, Verlauf
import { useMemo, useState } from 'react'
import { satzPinyin, trenne } from '../logic/comics'
import {
  aufgabe,
  auswerten,
  LUECKE,
  richtig,
  STUFEN,
  umfang,
  vergleich,
  type Aufgabe,
  type Ergebnis,
  type Mass,
  type Modus,
  type Vorrat,
} from '../logic/probetest'
import { status } from '../logic/text'
import { say, useSpeech } from '../services/speech'
import { dropBox, pendingBox } from '../services/spot'
import { log, useApp } from '../services/store'
import { date } from '../ui/charts'
import { useLevel } from '../ui/level'
import { D, Head, I, lvl, Seg, type Go } from '../ui/ui'
import { geradeFertig, starte, useVorrat } from './Quiz'
import { useLex } from './Read'

const HINWEIS = 'Übungstest, kein offizielles HSK-Ergebnis.'
const pz = (x: number) => Math.round(x * 100)
/** Messwert mit einer Standardabweichung, der Strich ist die Erwartung der App. */
function Balken({ t, m, x }: { t: string; m: Mass; x?: number }) {
  return (
    <div className="stack" style={{ gap: 5 }}>
      <div className="between">
        <span>{t}</span>
        <span className="mono sm">
          {pz(m.p)} %{' '}
          <span className="mu">
            ({pz(m.lo)} bis {pz(m.hi)})
          </span>
        </span>
      </div>
      <div
        className="mess"
        role="img"
        aria-label={`${t}: ${pz(m.p)} Prozent, unsicher zwischen ${pz(m.lo)} und ${pz(m.hi)}${x === undefined ? '' : `, erwartet ${pz(x)}`}`}
      >
        <i className="spanne" style={{ left: `${m.lo * 100}%`, width: `${(m.hi - m.lo) * 100}%` }} />
        <i className="punkt" style={{ left: `${m.p * 100}%` }} />
        {x !== undefined && <i className="soll" style={{ left: `${x * 100}%` }} />}
      </div>
    </div>
  )
}
const name = (e: Ergebnis) => `HSK ${e.lv}, ${e.m === 'kurz' ? 'Kurztest' : 'voller Umfang'}`

function Resultat({ e, go, v, auf }: { e: Ergebnis; go: Go; v: Vorrat | null; auf: boolean }) {
  const [alle, setAlle] = useState(auf),
    r = auswerten(e),
    erwartet = e.x >= 0 ? e.x : undefined,
    wie = erwartet === undefined ? null : vergleich(e)
  return (
    <section className="card">
      <div>
        <h2>{name(e)}</h2>
        <p className="sm mu">
          {date(e.t)}: {r.alle.k} von {r.alle.n} richtig{e.o ? ', über der Zeit' : ''}. Die Prozente sind um
          Ratetreffer bereinigt, in Klammern die Unsicherheit (1σ).
        </p>
      </div>
      <Balken t="Gesamt" m={r.alle} x={erwartet} />
      {r.h.n > 0 && <Balken t="Hören" m={r.h} />}
      {r.l.n > 0 && <Balken t="Lesen" m={r.l} />}
      {r.s.n > 0 && <Balken t="Schreiben" m={r.s} />}
      {wie && (
        <p className="sm">
          <i className="sollz" /> Erwartung der App: {pz(erwartet!)} %.{' '}
          {wie === 'passt'
            ? 'Das passt zusammen.'
            : wie === 'hoeher'
              ? 'Du warst deutlich besser als erwartet.'
              : 'Du warst deutlich schlechter als erwartet.'}
        </p>
      )}
      <button className="sec" aria-expanded={alle} onClick={() => setAlle(!alle)}>
        {alle ? 'Aufgaben ausblenden' : 'Alle Aufgaben ansehen'}
      </button>
      {alle && (v ? <Aufgaben e={e} v={v} go={go} /> : <p className="mu sm">Aufgaben werden geladen …</p>)}
      <p className="sm mu">{HINWEIS}</p>
    </section>
  )
}
function Aufgaben({ e, v, go }: { e: Ergebnis; v: Vorrat; go: Go }) {
  const list = useMemo(() => e.q.split(' ').map((id) => aufgabe(id, e.s, v)), [e, v])
  return (
    <ol className="loesungen">
      {list.map((x, i) =>
        x ? (
          <Loesung key={x.id} x={x} c={e.r[i]} gleich={e.v === v.stand} go={go} />
        ) : (
          <li key={i} className="sm mu">
            Diese Aufgabe gibt es nicht mehr. Deine Antwort war {richtig(e.r[i]) ? 'richtig' : 'falsch'}.
          </li>
        ),
      )}
    </ol>
  )
}
function Loesung({ x, c, gleich, go }: { x: Aufgabe; c: string; gleich: boolean; go: Go }) {
  const a = useApp(),
    { lex } = useLex(),
    ok = richtig(c),
    deutsch = x.art === 'wort' || x.art === 'satz',
    voll = x.zh.replace(LUECKE, x.antworten[0]),
    st = status(a.st, x.wort)
  return (
    <li>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <span className={ok ? 'okc' : 'err'} style={{ fontWeight: 600 }}>
          {ok ? 'Richtig' : 'Falsch'}
        </span>
        <span className="grow sm mu" style={{ textAlign: 'right' }}>
          {x.teil === 'h' ? 'Hören' : x.teil === 'l' ? 'Lesen' : 'Schreiben'}
        </span>
      </div>
      <div className="row">
        <p
          className="hz grow"
          lang="zh-CN"
          style={{ fontSize: 22, lineHeight: 1.45, whiteSpace: 'pre-line' }}
        >
          {voll}
        </p>
        <button className="ico lc" aria-label={`${voll} anhören`} onClick={() => say(voll)}>
          <I d={D.say} s={22} />
        </button>
      </div>
      {voll.split('\n').map((s, i) => (
        <p key={i} className="sm lc" lang="zh-Latn">
          {satzPinyin(trenne(s, { gloss: {} }, a.d, lex), a.d, lex)}
        </p>
      ))}
      {!deutsch && <p>{x.de}</p>}
      {x.frage && (
        <p className="hz" lang="zh-CN">
          {x.frage}
        </p>
      )}
      <p>
        <span className="mu">Richtig: </span>
        <span className={deutsch ? '' : 'hz'}>{x.antworten[0]}</span>
      </p>
      {!ok && (
        <p>
          <span className="mu">Deine Antwort: </span>
          <span className={deutsch ? '' : 'hz'}>
            {c === '-'
              ? 'keine'
              : x.art === 'tippen'
                ? 'andere Zeichen'
                : gleich
                  ? x.antworten[+c]
                  : 'eine der anderen'}
          </span>
        </p>
      )}
      {x.warum && <p className="sm mu">{x.warum}</p>}
      {!ok && (
        <div className="row links">
          <button
            className="lc sm"
            disabled={st === 'learn'}
            onClick={() =>
              void log([
                {
                  k: 'add',
                  z: x.wort,
                  fam: false,
                  ...(x.art === 'wort' ? {} : { s: voll.replace('\n', '') }),
                },
              ])
            }
          >
            {st === 'learn' ? `${x.wort} wird gelernt` : `${x.wort} lernen`}
          </button>
          {a.d.byZ.has(x.wort) && (
            <button
              className="lc sm"
              aria-label={`Mehr zu ${x.wort}`}
              onClick={() => go({ v: 'word', z: x.wort, from: { v: 'tests' } })}
            >
              Mehr
            </button>
          )}
        </div>
      )}
    </li>
  )
}

export function Tests({ go }: { go: Go }) {
  const a = useApp(),
    { l } = useLevel(),
    { v, err } = useVorrat(),
    { missing } = useSpeech(),
    [lv, setLv] = useState(Math.min(3, l.next)),
    [m, setM] = useState<Modus>('kurz'),
    [box, setBox] = useState(pendingBox),
    [neu] = useState(geradeFertig),
    [offen, setOffen] = useState<string | null>(null),
    tests = [...a.st.tests].reverse(),
    u = umfang(lv, m),
    zahl = (k: string) =>
      Object.entries(u).reduce((s, [x, n]) => s + (x[0] === k && x !== 'minuten' ? n! : 0), 0),
    gezeigt = tests.find((e) => e.id === offen) ?? tests[0]
  return (
    <main className="col wide">
      <Head t="Test" sub="Hören und Lesen im Stil der HSK-Prüfung" />
      {box?.key === 'quiz' && (
        <section className="card">
          <h2>Angefangener Test</h2>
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
            <button className="main grow" onClick={() => go({ v: 'quiz' })}>
              Fortsetzen
            </button>
          </div>
        </section>
      )}
      <div className="cols">
        <div className="colstack">
          {neu && gezeigt && <Resultat key={gezeigt.id} e={gezeigt} go={go} v={v} auf={gezeigt.id === neu} />}
          <section className="card">
            <h2>{tests.length ? 'Neuer Test' : 'Teste deinen Stand'}</h2>
            <Seg v={lv} set={setLv} o={STUFEN.map((k): [number, string] => [k, `HSK ${k}`])} />
            <Seg
              v={m}
              set={setM}
              o={[
                ['kurz', 'Kurztest'],
                ['voll', 'Voller Umfang'],
              ]}
            />
            <p className="sm mu">
              {missing ? '' : `${zahl('h')} Aufgaben Hören, `}
              {zahl('l')} Lesen{zahl('s') ? `, ${zahl('s')} Schreiben` : ''}.{' '}
              {u.minuten ? `Dafür sind ${u.minuten} Minuten vorgesehen.` : 'Dauert etwa 5 Minuten.'}
            </p>
            {missing && (
              <p className="note">
                Auf diesem Gerät fehlt eine chinesische Stimme. Deshalb gibt es hier nur den Leseteil.
                Installiere „Chinesisch (Festland)“ in den Einstellungen für Sprachausgabe.
              </p>
            )}
            {err && <p className="sm err">{err}</p>}
            <button
              className="main"
              disabled={!v}
              onClick={() => {
                if (!v) return
                starte(v, lv, m, missing)
                dropBox()
                go({ v: 'quiz' })
              }}
            >
              {v || err ? 'Test starten' : 'Aufgaben werden geladen …'}
            </button>
            <p className="sm mu">{HINWEIS} Der Test ändert nichts an deinen Karten und deiner Serie.</p>
          </section>
        </div>
        <div className="colstack">
          {!neu && gezeigt && <Resultat key={gezeigt.id} e={gezeigt} go={go} v={v} auf={!!offen} />}
          {tests.length > 1 && (
            <section className="card">
              <div>
                <h2>Verlauf</h2>
                <p className="sm mu">Ein einzelner Test ist ungenau. Erst mehrere zeigen einen Trend.</p>
              </div>
              {tests.slice(0, 20).map((e) => (
                <button
                  key={e.id}
                  className="verlauf"
                  aria-current={e.id === gezeigt.id ? 'true' : undefined}
                  onClick={() => {
                    setOffen(e.id)
                    scrollTo(0, 0)
                  }}
                >
                  <Balken t={`${date(e.t)} · ${name(e)}`} m={auswerten(e).alle} />
                </button>
              ))}
            </section>
          )}
          <button
            className="card"
            style={{ textAlign: 'left' }}
            onClick={() => go({ v: 'stats', from: { v: 'tests' } })}
          >
            <span className="between" style={{ width: '100%' }}>
              <h2>Statistik</h2>
              <span className="mono">HSK {lvl(l.score)}</span>
            </span>
            <span className="sm mu">
              Der HSK-Stand schätzt aus deinen Karten, wie viel der Wortliste du kennst. Der Test misst, was
              du davon in Sätzen verstehst. Beides muss nicht gleich sein.
            </span>
          </button>
        </div>
      </div>
    </main>
  )
}
