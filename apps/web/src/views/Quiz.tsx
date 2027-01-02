// Laufender Probetest: kein Pinyin, kein Wörterbuch, keine Rückmeldung bis zum Ende
import { useEffect, useRef, useState } from 'react'
import { setSperre } from '../app/nav'
import { recall, strip } from '../logic/core'
import type { Examples } from '../logic/examples-data'
import { loadExamples } from '../logic/examples-data'
import {
  aufgabe,
  LUECKE,
  reihenfolge,
  uhr,
  umfang,
  vorrat,
  waehle,
  type Aufgabe,
  type Modus,
  type Vorrat,
} from '../logic/probetest'
import { recording, say, stop } from '../services/speech'
import { finish, useClock, useFixed, useKept } from '../services/spot'
import { peek, record, sync, useApp } from '../services/store'
import { D, I, type Go } from '../ui/ui'

/** Steht fest, sobald der Test beginnt, auch auf einem anderen Gerät. */
type Plan = { lv: number; m: Modus; seed: number; q: string[]; x: number; v: string }
let auftrag: Plan | null = null,
  frisch = '',
  bereit: Vorrat | null = null

export function useVorrat() {
  const a = useApp(),
    [v, set] = useState(bereit),
    [err, setErr] = useState('')
  useEffect(() => {
    if (bereit) return
    let on = true
    loadExamples().then(
      (ex: Examples) => {
        bereit ??= vorrat(a.d, ex)
        if (on) set(bereit)
      },
      () =>
        on && setErr('Die Beispielsätze konnten nicht geladen werden. Für den ersten Test brauchst du Netz.'),
    )
    return () => {
      on = false
    }
  }, [a.d])
  return { v, err }
}
/** Stellt den Test zusammen. Danach wechselt die Ansicht zu „quiz“. */
export function starte(v: Vorrat, lv: number, m: Modus, nurLesen: boolean) {
  const { st } = peek(),
    seed = Math.floor(Math.random() * 2 ** 31),
    q = waehle(v, lv, m, seed, st.tests, {
      nurLesen,
      hoerbar: (z) => !!recording(z),
    }),
    now = Date.now(),
    wort = q.flatMap((id) => aufgabe(id, seed, v)?.wort ?? [])
  // Vor dem Test berechnet: Der Lernstand entscheidet nicht über die Auswahl, nur über diese Erwartung.
  const x =
    st.placed && wort.length ? wort.reduce((s, z) => s + recall(st.rec.get(z), now), 0) / wort.length : -1
  auftrag = { lv, m, seed, q, x: Math.round(x * 1000) / 1000, v: v.stand }
}
/** Der gerade beendete Test, einmal abgefragt */
export const geradeFertig = () => {
  const id = frisch
  frisch = ''
  return id
}

export function Quiz({ go }: { go: Go }) {
  const plan = useFixed<Plan | null>('plan', () => auftrag),
    { v, err } = useVorrat(),
    weg = () => {
      setSperre(null)
      finish({ v: 'tests' })
      go({ v: 'tests' })
    }
  if (plan && v && plan.v === v.stand) return <Lauf plan={plan} v={v} ende={weg} />
  return (
    <main className="col full">
      {plan && !v && !err ? (
        <p className="mu">Test wird geladen …</p>
      ) : (
        <>
          <p>
            {err ||
              (plan
                ? 'Dieser Test wurde mit einer anderen Version der App begonnen und lässt sich hier nicht fortsetzen. Aktualisiere beide Geräte oder beginne neu.'
                : 'Hier läuft gerade kein Test.')}
          </p>
          <button className="main" onClick={weg}>
            Zum Tab „Test“
          </button>
        </>
      )}
    </main>
  )
}

const TEIL = { h: 'Hören', l: 'Lesen', s: 'Schreiben' }
const FRAGE: Partial<Record<Aufgabe['art'], string>> = {
  wort: 'Was bedeutet das Wort?',
  satz: 'Was bedeutet der Satz?',
  luecke: 'Was passt in die Lücke?',
  antwort: 'Welche Antwort passt?',
  tippen: 'Tippe die fehlenden Zeichen.',
}
const OFT = 2
function Lauf({ plan, v, ende }: { plan: Plan; v: Vorrat; ende: () => void }) {
  const a = useApp(),
    [i, setI] = useKept('i', 0),
    [r, setR] = useKept('r', ''),
    [wahl, setWahl] = useKept<number | null>('wahl', null, i),
    [text, setText] = useKept('text', '', i),
    [gehoert, setGehoert] = useKept('gehoert', 0, i),
    [ohneUhr, setOhneUhr] = useKept('ohneUhr', false),
    zeit = useClock('zeit'),
    [, tick] = useState(0),
    [raus, setRaus] = useState(false),
    nein = useRef<HTMLButtonElement>(null)
  // „Zurück“ im Browser bricht nicht einfach ab, sondern fragt nach.
  useEffect(() => {
    setSperre(() => setRaus(true))
    return () => {
      setSperre(null)
      stop()
    }
  }, [])
  useEffect(() => {
    if (raus) nein.current?.focus()
  }, [raus])
  useEffect(() => {
    if (plan.m === 'kurz' || ohneUhr) return
    const t = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [ohneUhr, plan.m])
  const n = plan.q.length,
    x = aufgabe(plan.q[i], plan.seed, v),
    limit = (umfang(plan.lv, plan.m).minuten ?? 0) * 60000,
    rest = limit - zeit()
  const weiter = (c: string) => {
    stop()
    const neu = r + c
    if (neu.length < n) {
      setR(neu)
      setI(i + 1)
      return scrollTo(0, 0)
    }
    const { evs } = record([
      {
        k: 'test',
        lv: plan.lv,
        m: plan.m,
        s: plan.seed,
        q: plan.q.join(' '),
        r: neu,
        x: plan.x,
        v: plan.v,
        ...(limit && zeit() > limit ? { o: true } : {}),
      },
    ])
    frisch = evs[0].id
    ende()
    void sync(true)
  }
  const teilN = plan.q.filter((id) => id[0] === plan.q[i][0]).length,
    teilI = plan.q.slice(0, i + 1).filter((id) => id[0] === plan.q[i][0]).length
  return (
    <main className="col full quiz">
      <header className="row">
        <button
          className="ico"
          style={{ marginLeft: -12 }}
          aria-label="Test abbrechen"
          onClick={() => setRaus(true)}
        >
          <I d={D.close} />
        </button>
        <div
          className="bar grow"
          role="progressbar"
          aria-valuenow={i}
          aria-valuemax={n}
          aria-label="Fortschritt"
        >
          <i style={{ width: `${(i / n) * 100}%` }} />
        </div>
        <span className="mono sm mu">
          {i + 1}/{n}
        </span>
      </header>
      <div className="between sm mu">
        <span>
          HSK {plan.lv} · {TEIL[plan.q[i][0] as 'h']} {teilI} von {teilN}
        </span>
        {limit > 0 && (
          <button className="sm mu" onClick={() => setOhneUhr(!ohneUhr)}>
            {ohneUhr ? 'Zeit anzeigen' : rest >= 0 ? `noch ${uhr(rest)}` : `${uhr(-rest)} über der Zeit`}
          </button>
        )}
      </div>
      {!x ? (
        <button className="main" onClick={() => weiter('-')}>
          Diese Aufgabe fehlt. Weiter
        </button>
      ) : (
        <Frage
          key={x.id}
          x={x}
          seed={plan.seed}
          wahl={wahl}
          setWahl={setWahl}
          text={text}
          setText={setText}
          gehoert={gehoert}
          hoere={() => {
            setGehoert(gehoert + 1)
            say(x.zh)
          }}
          py={x.art === 'tippen' ? (a.d.byZ.get(x.wort)?.py ?? '') : ''}
          weiter={weiter}
          letzte={i + 1 === n}
        />
      )}
      {raus && (
        <div className="frage" role="alertdialog" aria-modal="true" aria-label="Test abbrechen?">
          <div className="card">
            <h2>Test abbrechen?</h2>
            <p>Die bisherigen Antworten werden nicht gespeichert.</p>
            <div className="row">
              <button className="sec grow err" onClick={ende}>
                Abbrechen
              </button>
              <button className="main grow" ref={nein} onClick={() => setRaus(false)}>
                Weitermachen
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}

function Frage({
  x,
  seed,
  wahl,
  setWahl,
  text,
  setText,
  gehoert,
  hoere,
  py,
  weiter,
  letzte,
}: {
  x: Aufgabe
  seed: number
  wahl: number | null
  setWahl: (n: number) => void
  text: string
  setText: (s: string) => void
  gehoert: number
  hoere: () => void
  py: string
  weiter: (c: string) => void
  letzte: boolean
}) {
  const hoeren = x.teil === 'h',
    deutsch = x.art === 'wort' || x.art === 'satz',
    ab = letzte ? 'Test beenden' : 'Weiter'
  return (
    <form
      className="stack grow"
      style={{ gap: 16 }}
      onSubmit={(e) => {
        e.preventDefault()
        if (x.art === 'tippen') {
          if (strip(text)) weiter(strip(text) === strip(x.antworten[0]) ? '0' : '1')
        } else if (wahl !== null) weiter(String(wahl))
      }}
    >
      {hoeren ? (
        <button
          type="button"
          className="main row"
          style={{ justifyContent: 'center' }}
          disabled={gehoert >= OFT}
          onClick={hoere}
        >
          <I d={D.say} s={22} />
          {gehoert >= OFT ? 'Zweimal gehört' : gehoert ? 'Noch einmal anhören' : 'Anhören'}
        </button>
      ) : (
        <p
          className="hz"
          lang="zh-CN"
          style={{ fontSize: x.art === 'wort' ? 46 : 25, lineHeight: 1.6, whiteSpace: 'pre-line' }}
        >
          {x.zh.split(LUECKE).map((s, i) => (
            <span key={i}>
              {i > 0 && <span className="loch" aria-label="Lücke" />}
              {s}
            </span>
          ))}
        </p>
      )}
      <h1 className={x.frage ? 'hz' : ''} lang={x.frage ? 'zh-CN' : undefined} style={{ fontSize: 21 }}>
        {x.frage ?? FRAGE[x.art]}
      </h1>
      {x.art === 'tippen' ? (
        <>
          <label className="stack sm mu" style={{ gap: 6 }}>
            Gesucht: {py}
            <input
              className="field hz"
              style={{ fontSize: 24, minHeight: 60, color: 'var(--tx)' }}
              lang="zh-CN"
              autoComplete="off"
              autoCorrect="off"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <div className="stack dock unten">
            <button className="main" disabled={!strip(text)}>
              {ab}
            </button>
            <button type="button" className="sec" onClick={() => weiter('-')}>
              Weiß ich nicht
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="stack" role="radiogroup" aria-label="Antworten">
            {reihenfolge(x, seed).map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={wahl === k}
                className={`sec antw${deutsch ? '' : ' hz'}`}
                lang={deutsch ? undefined : 'zh-CN'}
                onClick={() => setWahl(k)}
              >
                {x.antworten[k]}
              </button>
            ))}
          </div>
          <p className="sm mu">
            Unsicher? Dann rate. Die Auswertung rechnet heraus, was man durch Raten trifft.
          </p>
          <div className="dock unten">
            <button className="main" disabled={wahl === null}>
              {ab}
            </button>
          </div>
        </>
      )}
    </form>
  )
}
