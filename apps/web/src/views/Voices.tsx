// Comics einsprechen: Blase für Blase aufnehmen. Die Aufnahmen bleiben auf diesem Gerät.
import { useEffect, useState } from 'react'
import { finde, satz, satzPinyin, trenne } from '../logic/comics'
import { blasen, MAX_MS } from '../logic/stimmen'
import { bild, brauche } from '../services/offline'
import { stop } from '../services/speech'
import { useApp } from '../services/store'
import {
  dropVoice,
  dropVoices,
  exportVoices,
  importVoices,
  saveVoice,
  speakLine,
  useVoices,
  useVoiceSize,
} from '../services/voices'
import { Confirm } from '../ui/Confirm'
import { D, Head, I, type Go } from '../ui/ui'
import { useRecorder } from '../ui/useRecorder'
import { useLex } from './Read'

export function Voices({ c, go }: { c: string; go: Go }) {
  const a = useApp(),
    { lex } = useLex(),
    f = finde(c)?.folge,
    list = f ? blasen(f) : [],
    [i, setI] = useState(0),
    [msg, setMsg] = useState(''),
    da = useVoices(c),
    x = list[i],
    r = useRecorder(MAX_MS, (b) => {
      setMsg('')
      void saveVoice(x.k, c, b).catch((e: Error) => setMsg(e.message))
    }),
    zurueck = () => go({ v: 'comics' })
  useEffect(() => stop, [])
  useEffect(() => {
    if (f) brauche(f.panels)
  }, [c]) // eslint-disable-line
  if (!f || !x)
    return (
      <main className="col full">
        <Head t="Einsprechen" back={zurueck} find={false} />
        <p className="mu">Diese Folge hat noch keine Sprechblasen.</p>
      </main>
    )
  const text = satz(x.blase),
    url = da.get(x.k),
    rec = r.state === 'rec',
    gehe = (n: number) => {
      stop()
      setMsg('')
      setI(n)
    },
    fertig = list.filter((y) => da.has(y.k)).length
  return (
    <main className="col full">
      <Head t="Einsprechen" sub={f.titelDe} back={zurueck} find={false} />
      {a.volatile ? (
        <p className="note">Dieser Browser speichert hier nichts dauerhaft. Aufnahmen gehen deshalb nicht.</p>
      ) : !r.can ? (
        <p className="note">Dieser Browser kann nicht aufnehmen.</p>
      ) : null}
      <div className="between sm mu">
        <span>
          Blase {i + 1} von {list.length}
        </span>
        <span>{fertig} aufgenommen</span>
      </div>
      <img
        src={bild(x.panel.bild)}
        alt={x.panel.alt}
        style={{ width: '100%', maxHeight: '34vh', objectFit: 'cover', borderRadius: 14 }}
      />
      <section className="card" style={{ textAlign: 'center' }}>
        <p className="hz" lang="zh-CN" style={{ fontSize: 30, lineHeight: 1.35 }}>
          {text}
        </p>
        <p className="lc" lang="zh-Latn">
          {satzPinyin(trenne(text, f, a.d, lex, a.st.split), a.d, lex)}
        </p>
        <p className="mu">{x.blase.uebersetzung}</p>
      </section>
      <button
        className={`main row${rec ? ' err' : ''}`}
        style={{ justifyContent: 'center' }}
        disabled={!r.can || a.volatile || r.state === 'wait'}
        onClick={() => (rec ? r.stop() : r.start())}
      >
        <I d={rec ? D.stop : D.mic} s={22} />
        {rec ? 'Aufnahme beenden' : url ? 'Neu aufnehmen' : 'Aufnehmen'}
      </button>
      <div className="row">
        <button className="sec grow" disabled={rec} onClick={() => speakLine(text, url)}>
          {url ? 'Anhören' : 'Gerätestimme'}
        </button>
        {url && !rec && (
          <Confirm key={x.k} t="Löschen" sure="Wirklich löschen?" run={() => void dropVoice(x.k)} />
        )}
      </div>
      {(msg || r.err) && (
        <p className="sm err" role="alert">
          {msg || r.err}
        </p>
      )}
      <div className="row">
        <button className="sec grow" disabled={!i || rec} onClick={() => gehe(i - 1)}>
          Zurück
        </button>
        {i + 1 < list.length ? (
          <button className="sec grow" disabled={rec} onClick={() => gehe(i + 1)}>
            Weiter
          </button>
        ) : (
          <button className="sec grow" disabled={rec} onClick={zurueck}>
            Fertig
          </button>
        )}
      </div>
      <p className="sm mu">
        Die Aufnahmen bleiben auf diesem Gerät und gehen verloren, wenn du die App löschst. Unter
        „Einstellungen“ kannst du sie als Datei sichern. Höchstens 15 Sekunden je Blase.
      </p>
      {fertig > 0 && (
        <div className="row">
          <Confirm
            t="Aufnahmen dieser Folge löschen"
            sure="Wirklich alle löschen?"
            run={() => void dropVoices(c)}
          />
        </div>
      )}
    </main>
  )
}

/** Abschnitt in den Einstellungen */
export function VoiceBox() {
  const { n, text } = useVoiceSize(),
    { volatile } = useApp(),
    [msg, setMsg] = useState(''),
    err = (e: unknown) => setMsg(e instanceof Error ? e.message : 'Das hat nicht geklappt.')
  if (volatile) return null
  return (
    <section className="card">
      <h2>Eingesprochene Comics</h2>
      <p className="sm mu">
        {n ? `${n} ${n === 1 ? 'Aufnahme' : 'Aufnahmen'}, ${text}. ` : 'Noch keine Aufnahmen. '}
        Sie liegen nur auf diesem Gerät und gehen verloren, wenn du die App löschst.
      </p>
      <div className="row">
        <button className="sec grow" disabled={!n} onClick={() => void exportVoices().catch(err)}>
          Aufnahmen sichern
        </button>
        <label className="sec grow" style={{ display: 'grid', placeItems: 'center', cursor: 'pointer' }}>
          Aufnahmen laden
          <input
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const x = e.target.files?.[0]
              e.target.value = ''
              if (!x) return
              try {
                const r = await importVoices(x)
                setMsg(
                  `${r.added} Aufnahmen übernommen${r.skipped ? `, ${r.skipped} fehlerhafte übersprungen` : ''}`,
                )
              } catch (q) {
                err(q)
              }
            }}
          />
        </label>
      </div>
      {n > 0 && (
        <div className="row">
          <Confirm t="Alle löschen" sure="Wirklich alle löschen?" run={() => void dropVoices().catch(err)} />
        </div>
      )}
      {msg && (
        <p className="sm" role="status">
          {msg}
        </p>
      )}
    </section>
  )
}
