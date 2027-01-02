import { useEffect, useRef, useState } from 'react'
import { Backup } from './Backup'
import { date } from '../ui/charts'
import { COLORS, isHex } from '../ui/color'
import { VoiceBox } from './Voices'
import { Profile } from './Profile'
import { calendar } from '../services/reminder'
import { say } from '../services/speech'
import {
  DEMO,
  download,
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
} from '../services/store'
import { Head, Seg, type View } from '../ui/ui'
import { label, newer, update, VERSION, type Version } from '../app/version'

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
function About() {
  const [neu, setNeu] = useState<Version | null>(null),
    [busy, setBusy] = useState(false)
  useEffect(() => {
    let on = true
    if (!DEMO) void newer().then((v) => on && setNeu(v))
    return () => {
      on = false
    }
  }, [])
  return (
    <section className="card">
      <h2>Über die App</h2>
      <p className="sm">{label(VERSION)}</p>
      {neu && (
        <>
          <p className="sm">Version {neu.version} ist da.</p>
          <button
            className="sec"
            disabled={busy}
            onClick={() => {
              setBusy(true)
              void update()
            }}
          >
            {busy ? 'Wird geladen …' : 'Jetzt aktualisieren'}
          </button>
        </>
      )}
    </section>
  )
}
function Switch({ on, set, t, sub }: { on: boolean; set: (on: boolean) => void; t: string; sub: string }) {
  return (
    <label className="switch">
      <span className="grow">
        {t}
        <span className="sm mu">{sub}</span>
      </span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} />
    </label>
  )
}
function Reminder() {
  const [t, setT] = useState('19:00'),
    [ok, setOk] = useState(false)
  return (
    <div className="stack">
      <span className="sm mu">Tägliche Erinnerung</span>
      <div className="row">
        <input
          type="time"
          className="field"
          aria-label="Uhrzeit der Erinnerung"
          style={{ width: 120 }}
          value={t}
          onChange={(e) => setT(e.target.value)}
        />
        <button
          className="sec grow"
          disabled={!t}
          onClick={() =>
            void download('hanzi-erinnerung.ics', 'text/calendar', calendar(t)).then(
              () => setOk(true),
              () => {},
            )
          }
        >
          In den Kalender
        </button>
      </div>
      <span className="sm mu">
        {ok
          ? 'Öffne die Datei, um den Termin zu übernehmen. Ändern oder löschen kannst du ihn im Kalender.'
          : 'Dein Kalender erinnert dich dann jeden Tag, auch ohne Netz.'}
      </span>
    </div>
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
            <span className="sm mu">Tagesziel: Antworten am Tag</span>
            <Seg
              v={s.goal}
              set={(goal) => void saveSet({ goal })}
              o={[
                [20, '20'],
                [40, '40'],
                [60, '60'],
                [100, '100'],
              ]}
            />
          </div>
          <Reminder />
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
        {a.sync.state !== 'off' && (
          <section className="card">
            <h2>Geräte und Daten</h2>
            <Switch
              on={s.resume}
              set={(resume) => void saveSet({ resume })}
              t="Auf allen Geräten an derselben Stelle weitermachen"
              sub="Aus: Jedes Gerät merkt sich nur seine eigene Stelle."
            />
            <Switch
              on={s.saver}
              set={(saver) => void saveSet({ saver })}
              t="Daten sparen"
              sub="Gleicht beim Üben seltener ab und lädt Comics erst beim Öffnen."
            />
          </section>
        )}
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
        <VoiceBox />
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
        {a.st.flags.length > 0 && (
          <section className="card">
            <div>
              <h2>Gemeldete Fehler</h2>
              <p className="sm mu">
                Sichere die Liste als Datei und gib sie jemandem, der Chinesisch spricht.
              </p>
            </div>
            {a.st.flags.map((x) => (
              <div key={x.id} className="row">
                <span className="grow" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                  {x.z}
                  <span className="sm mu" style={{ display: 'block' }}>
                    {x.note || 'ohne Hinweis'}
                  </span>
                </span>
                <button
                  className="sm mu"
                  aria-label={`${x.z} erledigt`}
                  onClick={() => void log([{ k: 'undo', x: x.id }])}
                >
                  Erledigt
                </button>
              </div>
            ))}
            <button
              className="sec"
              onClick={() =>
                void download(
                  'hanzi-fehler.txt',
                  'text/plain',
                  a.st.flags.map((x) => `${date(x.t)}\t${x.z}\t${x.note}`).join('\n'),
                ).catch(() => {})
              }
            >
              Liste als Datei sichern
            </button>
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
        <About />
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
        HanDeDict (CC BY-SA), angepasst. Bausteine: Make Me a Hanzi (LGPL). Strichfolge: Make Me a Hanzi und
        Arphic (Arphic Public License). Aufnahmen: Audio-CMN (CC BY-SA 4.0, 2015), Chen Wang, Yue Tan, Nicolas
        Vion, Hugo Pierre Lopez. Beispielsätze: Tatoeba (CC BY 2.0 FR), Schriftzeichen vereinfacht.
        Zeichenerklärungen, eigene Beispielsätze, Geschichten und Grammatik sind KI-erstellt und noch nicht
        von Muttersprachlern geprüft.
      </p>
    </main>
  )
}
