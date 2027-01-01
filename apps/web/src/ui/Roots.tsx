import { ART, root } from '../logic/origin'

/** Kurzfassung für Lernkarte und Zeichenliste */
export function RootLine({ z }: { z: string }) {
  const r = root(z)
  if (!r) return null
  return (
    <span className="root sm" lang="de">
      {r.art !== 'k' && r.parts.length > 0 && (
        <span className="mu">
          {r.parts.map((p, i) => (
            <span key={i}>
              {i > 0 && ' + '}
              <span className="hz">{p.z}</span> {p.name || p.py}
            </span>
          ))}
        </span>
      )}
      {r.text && <span>{r.text}</span>}
    </span>
  )
}

/** Ausführlich auf der Seite eines Zeichens */
export function RootCard({ z, open }: { z: string; open: (z: string) => (() => void) | undefined }) {
  const r = root(z)
  if (!r) return null
  return (
    <section className="stack">
      <h2>So ist es aufgebaut</h2>
      <div className="sm mu">{ART[r.art]}</div>
      {r.text && <p>{r.text}</p>}
      {r.parts.length > 0 && (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))' }}>
          {r.parts.map((p, i) => {
            const go = open(p.z),
              body = (
                <>
                  <span className="hz" style={{ fontSize: 30 }}>
                    {p.z}
                  </span>
                  <span className="sm" style={{ textAlign: 'left' }}>
                    {p.role === 'Klang' ? p.py : p.name || p.py}
                    <span className="mu" style={{ display: 'block' }}>
                      {p.role}
                    </span>
                  </span>
                </>
              ),
              style = { flexDirection: 'row', padding: '8px 14px' } as const
            return go ? (
              <button key={i} className="card row" style={style} onClick={go}>
                {body}
              </button>
            ) : (
              <div key={i} className="card row" style={style}>
                {body}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
