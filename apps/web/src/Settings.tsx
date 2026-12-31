import { useEffect, useRef, useState } from 'react'
import { Backup } from './Backup'
import { COLORS, isHex } from './color'
import { Profile } from './Profile'
import { say } from './speech'
import {
  DEMO,
  exportJson,
  exportLegacy,
  importJson,
  loadSample,
  log,
  logout,
  previewSet,
  reset,
  saveSet,
  sync,
  useApp,
} from './store'
import { Head, Seg, type View } from './ui'

/** Freie Farbwahl: während des Ziehens nur Vorschau, gespeichert wird beim Schließen. */
function Pick({ v }: { v: string }) {
  const el = useRef<HTMLInputElement>(null),
    own = !COLORS.some(([h]) => h.toLowerCase() === v.toLowerCase())
  useEffect(() => {
    const e = el.current!,
      done = () => void saveSet({ btn: e.value.toUpperCase() })
    e.addEventListener('change', done)
    return () => e.removeEventListener('change', done)
  }, [])
  return (
    <label aria-pressed={own} title="Eigene Farbe" style={own ? { background: v } : undefined}>
      <input
        ref={el}
        id="btncolor"
        type="color"
        aria-label="Eigene Farbe"
        defaultValue={isHex(v) ? v : '#F2B84B'}
        onInput={(e) => previewSet({ btn: e.currentTarget.value })}
      />
    </label>
  )
}
export function More({ go }: { go: (v: View) => void }) {
  const a = useApp(),
    [msg, setMsg] = useState(''),
    s = a.set
  return (
    <main className="col wide">
      <Head t="Einstellungen" back={() => go({ v: 'home' })} />
      <div className="masonry">
        <Profile />
        <section className="card">
          <h2>Lernen</h2>
          <div className="stack">
            <span className="sm mu">Zeit am Tag</span>
            <Seg
              v={s.minutes}
              set={(minutes) => void saveSet({ minutes })}
              o={[
                [15, '15 min'],
                [25, '25 min'],
                [40, '40 min'],
              ]}
            />
          </div>
          <div className="stack">
            <span className="sm mu">Neue Wörter am Tag</span>
            <Seg
              v={s.newPerDay}
              set={(newPerDay) => void saveSet({ newPerDay })}
              o={[
                [4, '4'],
                [8, '8'],
                [12, '12'],
                [20, '20'],
              ]}
            />
          </div>
          <div className="stack">
            <span className="sm mu">Bedeutungen</span>
            <Seg
              v={s.en ? 'en' : 'de'}
              set={(x) => void saveSet({ en: x === 'en' })}
              o={[
                ['de', 'Deutsch'],
                ['en', 'Englisch'],
              ]}
            />
          </div>
        </section>
        <section className="card">
          <h2>Darstellung</h2>
          <Seg
            v={s.theme}
            set={(theme) => void saveSet({ theme })}
            o={[
              ['dark', 'Dunkel'],
              ['light', 'Hell'],
              ['auto', 'Wie Gerät'],
            ]}
          />
          <div className="stack">
            <span className="sm mu">Farbe der Buttons</span>
            <div className="swatches" role="group" aria-label="Farbe der Buttons">
              {COLORS.map(([h, l]) => (
                <button
                  key={h}
                  aria-label={l}
                  title={l}
                  aria-pressed={s.btn.toLowerCase() === h.toLowerCase()}
                  style={{ background: h }}
                  onClick={() => void saveSet({ btn: h })}
                />
              ))}
              <Pick v={s.btn} />
            </div>
            <button className="main" type="button" onClick={() => say('好')}>
              So sehen Buttons aus
            </button>
          </div>
        </section>
        <section className="card">
          <h2>Sicherung</h2>
          {a.sync.state === 'off' ? (
            <p className="sm mu">In dieser Vorschau gibt es keinen Abgleich.</p>
          ) : a.sync.user ? (
            <>
              <p className="sm">Angemeldet als {a.sync.user}</p>
              <Backup />
              <div className="row">
                <button className="sec grow" onClick={() => void sync()}>
                  Jetzt sichern
                </button>
                <button className="sm mu" onClick={logout}>
                  Abmelden
                </button>
              </div>
              {a.offlineAuthUnavailable && (
                <p className="sm err">Die Offline-Anmeldung ist in diesem Browser nicht verfügbar.</p>
              )}
            </>
          ) : (
            <Backup />
          )}
          <div className="row">
            <button
              className="sec grow"
              onClick={() =>
                void Promise.resolve(exportJson()).catch((e) => setMsg(e.message ?? 'Speichern abgelehnt'))
              }
            >
              Datei sichern
            </button>
            <label className="sec grow" style={{ display: 'grid', placeItems: 'center', cursor: 'pointer' }}>
              Datei laden
              <input
                type="file"
                accept="application/json,.json"
                hidden
                onChange={async (e) => {
                  const x = e.target.files?.[0]
                  if (!x) return
                  try {
                    const r = await importJson(x)
                    setMsg(
                      `${r.added} Einträge übernommen${r.skipped ? `, ${r.skipped} fehlerhafte übersprungen` : ''}`,
                    )
                  } catch (q) {
                    setMsg(q instanceof Error ? q.message : 'Datei konnte nicht gelesen werden')
                  }
                  e.target.value = ''
                }}
              />
            </label>
          </div>
          {msg && (
            <p className="sm" role="status">
              {msg}
            </p>
          )}
        </section>
        {(a.st.paused.size > 0 || a.st.split.size > 0) && (
          <section className="card">
            <h2>Deine Korrekturen</h2>
            {a.st.paused.size > 0 && (
              <div className="stack">
                <span className="sm mu">Pausierte Wörter. Antippen setzt sie fort.</span>
                <div className="chips">
                  {[...a.st.paused].map((z) => (
                    <button
                      key={z}
                      className="chip hz"
                      aria-label={`${z} fortsetzen`}
                      onClick={() => void log([{ k: 'mark', z, pause: false }])}
                    >
                      {z}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {a.st.split.size > 0 && (
              <div className="stack">
                <span className="sm mu">Von dir getrennte Wörter. Antippen fügt sie wieder zusammen.</span>
                <div className="chips">
                  {[...a.st.split].map((z) => (
                    <button
                      key={z}
                      className="chip hz"
                      aria-label={`${z} wieder zusammenfügen`}
                      onClick={() => void log([{ k: 'mark', z, split: false }])}
                    >
                      {z}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
        {!DEMO && (
          <section className="card">
            <h2>Alter Lernstand</h2>
            <p className="sm mu">
              Daten aus der früheren Version bleiben getrennt. Nur wenn sie zu diesem Konto gehören, sichere
              sie als Datei und lade sie oben.
            </p>
            <button
              className="sec"
              onClick={() =>
                void exportLegacy().catch((e) =>
                  setMsg(e instanceof Error ? e.message : 'Alter Lernstand konnte nicht gesichert werden.'),
                )
              }
            >
              Alten Lernstand sichern
            </button>
          </section>
        )}
        <button className="sec" onClick={() => go({ v: 'place' })}>
          {a.st.rated.size ? 'Einstufung fortsetzen' : 'Einstufung wiederholen'}
        </button>
        {DEMO && (
          <section className="card">
            <h2>Vorschau</h2>
            <div className="row">
              <button className="sec grow" onClick={() => void loadSample().then(() => go({ v: 'home' }))}>
                Beispieldaten laden
              </button>
              <button className="sec grow err" onClick={() => void reset().then(() => go({ v: 'home' }))}>
                Alles zurücksetzen
              </button>
            </div>
            <p className="sm mu">Beides löscht, was du hier bisher gelernt hast.</p>
          </section>
        )}
      </div>
      <p className="sm mu">
        HSK-Liste: drkameleon/complete-hsk-vocabulary (MIT), Englisch: CC-CEDICT (CC BY-SA), Deutsch:
        HanDeDict (CC BY-SA), angepasst. Bausteine: Make Me a Hanzi (LGPL). Beispielsätze: Tatoeba (CC BY 2.0
        FR), Schriftzeichen vereinfacht. Zeichenerklärungen, eigene Beispielsätze, Geschichten und Grammatik
        sind KI-erstellt und noch nicht von Muttersprachlern geprüft.
      </p>
    </main>
  )
}
