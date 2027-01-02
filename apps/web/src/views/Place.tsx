import { useMemo, useRef, useState } from 'react'
import { useKept } from '../services/spot'
import { log, useApp } from '../services/store'
import { D, I, FindBtn } from '../ui/ui'

export function Place({ done }: { done: () => void }) {
  const { d, st } = useApp(),
    all = useMemo(() => [1, 2, 3].flatMap((k) => d.chars[k]), [d]),
    // Weiter, wo die letzte Einstufung unterbrochen wurde.
    [p, setP] = useState(() =>
      Math.floor(
        Math.max(
          0,
          all.findIndex((z) => !st.rated.has(z)),
        ) / 30,
      ),
    ),
    [m, setM] = useKept<Record<string, 0 | 1>>('marks', {}, p),
    busy = useRef(false)
  const page = all.slice(p * 30, p * 30 + 30),
    pages = Math.ceil(all.length / 30)
  const finish = async () => {
    await log([{ k: 'done' }])
    done()
  }
  // Erst speichern, dann weiterblättern: Was als erledigt erscheint, übersteht auch ein Neuladen.
  const next = async (none: boolean) => {
    if (busy.current) return
    busy.current = true
    const rated = page.map((z) => ({
      k: 'place' as const,
      z,
      v: none ? (0 as const) : (m[z] ?? (2 as const)),
    }))
    if (p + 1 >= pages) {
      await log([...rated, { k: 'done' }])
      done()
    } else {
      await log(rated)
      setP(p + 1)
      scrollTo(0, 0)
    }
    busy.current = false
  }
  return (
    <main className="col full">
      <header className="row">
        <button className="ico" style={{ marginLeft: -12 }} aria-label="Später weitermachen" onClick={done}>
          <I d={D.close} />
        </button>
        <div className="bar grow">
          <i style={{ width: `${(p / pages) * 100}%` }} />
        </div>
        <span className="mono sm mu">
          {p + 1} / {pages}
        </span>
        <FindBtn />
      </header>
      <div>
        <h1 style={{ fontSize: 21 }}>Welche kennst du nicht sicher?</h1>
        <p className="sm mu">
          Einmal tippen: <span className="lc">unsicher</span>. Zweimal: <span className="err">unbekannt</span>
          . Kennen heißt: Klang und Bedeutung.
        </p>
      </div>
      <div className="grid">
        {page.map((z) => {
          const v: number = m[z] ?? 2
          return (
            <button
              key={z}
              className={`hz u${v}`}
              aria-label={`${z} ${['unbekannt', 'unsicher', 'bekannt'][v]}`}
              onClick={() =>
                setM((q) => {
                  const n = { ...q }
                  if (v === 2) n[z] = 1
                  else if (v === 1) n[z] = 0
                  else delete n[z]
                  return n
                })
              }
            >
              {z}
              <small>{v === 2 ? '\u00a0' : v ? 'unsicher' : 'unbek.'}</small>
            </button>
          )
        })}
      </div>
      <div className="stack" style={{ marginTop: 'auto' }}>
        <button className="main" onClick={() => void next(false)}>
          {p + 1 >= pages ? 'Fertig' : 'Weiter'}
        </button>
        <div className="row">
          <button className="sec grow" onClick={() => void next(true)}>
            Keines davon
          </button>
          <button className="sec grow" onClick={() => void finish()}>
            {st.placed ? 'Rest behalten' : 'Rest ist unbekannt'}
          </button>
        </div>
      </div>
    </main>
  )
}
