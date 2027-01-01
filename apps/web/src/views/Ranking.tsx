import { useEffect, useState } from 'react'
import { Avatar } from './Profile'
import { EACH, NAME, places, team, type By, type RankRow } from '../logic/rank'
import { DEMO, rank, saveSet, useApp } from '../services/store'
import { de, Seg } from '../ui/ui'

export function Ranking() {
  const a = useApp(),
    name = a.set.rank,
    [by, setBy] = useState<By>('n'),
    [edit, setEdit] = useState(false),
    [list, setList] = useState<RankRow[] | null>(null),
    [err, setErr] = useState(''),
    [again, setAgain] = useState(0)
  useEffect(() => {
    if (!name) return setList(null)
    let on = true
    setErr('')
    rank().then(
      (l) => on && setList(l),
      (e) => on && setErr(e instanceof Error ? e.message : 'Die Rangliste ist gerade nicht erreichbar.'),
    )
    return () => {
      on = false
    }
  }, [name, a.set.ava, again])
  if (!name || edit)
    return (
      <Join
        name={name}
        done={(n) => {
          if (n) void saveSet({ rank: n })
          setEdit(false)
        }}
      />
    )
  const goal = team(list ?? [], Date.now()),
    rows = places(list ?? [], by, Date.now())
  return (
    <section className="card">
      <div>
        <h2>Rangliste</h2>
        {DEMO && <p className="sm mu">Vorschau mit erfundenen Personen</p>}
      </div>
      <Seg
        v={by}
        set={setBy}
        o={[
          ['n', 'Diese Woche'],
          ['chars', 'Zeichen'],
          ['hsk', 'HSK'],
        ]}
      />
      <p className="sm mu">
        {
          {
            n: 'Antworten seit Montag',
            chars: 'Zeichen, die gerade sicher sitzen',
            hsk: 'Erreichter HSK-Stand',
          }[by]
        }
      </p>
      {err ? (
        <div className="stack">
          <p className="sm err" role="alert">
            {err}
          </p>
          <button className="sec" onClick={() => setAgain(again + 1)}>
            Erneut versuchen
          </button>
        </div>
      ) : !list ? (
        <p className="mu">Rangliste wird geladen …</p>
      ) : (
        <ol className="rank">
          {rows.map((r, i) => (
            <li key={i} className={r.me ? 'me' : ''} aria-current={r.me || undefined}>
              <span className="mono mu">{r.place}.</span>
              <span className="pic">
                <Avatar ava={r.ava} s={34} />
              </span>
              <span className="grow cut">
                {r.name}
                {r.me && <span className="sm mu"> (du)</span>}
              </span>
              <b className="mono">{by === 'hsk' ? de(r.v) : r.v.toLocaleString('de-DE')}</b>
            </li>
          ))}
        </ol>
      )}
      {list && list.length > 1 && goal.goal > 0 && (
        <div className="stack" style={{ gap: 6 }}>
          <div className="between">
            <b style={{ fontWeight: 500 }}>
              {goal.have >= goal.goal ? 'Wochenziel gemeinsam geschafft' : 'Gemeinsames Wochenziel'}
            </b>
            <span className="mono sm">
              {goal.have} / {goal.goal}
            </span>
          </div>
          <div className="bar">
            <i style={{ width: `${Math.min(1, goal.have / goal.goal) * 100}%` }} />
          </div>
          <span className="sm mu">Lerntage aller Teilnehmer, im Schnitt {EACH} je Person</span>
        </div>
      )}
      {list?.length === 1 && <p className="sm mu">Noch macht sonst niemand mit.</p>}
      <div className="between">
        <button className="sm mu" onClick={() => setEdit(true)}>
          Name ändern
        </button>
        <button
          className="sm mu"
          onClick={() => {
            void saveSet({ rank: '' }).then(() => rank().catch(() => {})) // sonst beim nächsten Abgleich
          }}
        >
          Nicht mehr mitmachen
        </button>
      </div>
    </section>
  )
}

function Join({ name, done }: { name: string; done: (n?: string) => void }) {
  const [v, setV] = useState(name),
    n = v.trim()
  return (
    <section className="card">
      <h2>Rangliste</h2>
      {!name && <p>Vergleiche dich mit den anderen Lernenden dieser App.</p>}
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (n) done(n)
        }}
      >
        <input
          className="field"
          aria-label="Dein Name in der Rangliste"
          placeholder="Dein Name in der Rangliste"
          autoComplete="nickname"
          maxLength={NAME}
          value={v}
          onChange={(e) => setV(e.target.value)}
        />
        <p className="sm mu">
          Andere Teilnehmer sehen diesen Namen, dein Profilbild, deine Antworten und Lerntage der Woche, deine
          sicheren Zeichen und deinen HSK-Stand. Deine Mailadresse, Wörter und Texte sehen sie nicht.
        </p>
        <div className="row">
          {name && (
            <button type="button" className="sec grow" onClick={() => done()}>
              Abbrechen
            </button>
          )}
          <button className="main grow" disabled={!n}>
            {name ? 'Speichern' : 'Mitmachen'}
          </button>
        </div>
      </form>
    </section>
  )
}
