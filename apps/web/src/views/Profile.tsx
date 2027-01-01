import { useEffect, useRef, useState } from 'react'
import { area, AVATARS, isPhoto, paint, shrink, type Crop } from '../logic/avatar'
import { saveSet, useApp } from '../services/store'
import { D, I } from '../ui/ui'

/** Rundes Profilbild, ohne Angabe das eigene. Ohne Auswahl erscheint das angegebene Symbol. */
export function Avatar({ s = 28, icon = D.user, ava: own }: { s?: number; icon?: string; ava?: string }) {
  const mine = useApp().set.ava,
    ava = own ?? mine
  if (!ava) return <I d={icon} s={Math.min(s, 40)} />
  return isPhoto(ava) ? (
    <img className="ava" src={ava} alt="" width={s} height={s} />
  ) : (
    <Animal a={ava} s={s} />
  )
}
const Animal = ({ a, s }: { a: string; s: number }) => (
  <span
    className="ava"
    aria-hidden="true"
    style={{
      width: s,
      height: s,
      fontSize: s * 0.62,
      background: AVATARS.find(([x]) => x === a)?.[2],
    }}
  >
    {a}
  </span>
)

export function Profile() {
  const { ava } = useApp().set,
    [img, setImg] = useState<ImageBitmap | null>(null),
    [msg, setMsg] = useState('')
  const load = async (f: File) => {
    setMsg('')
    try {
      setImg(await createImageBitmap(f))
    } catch {
      setMsg('Dieses Bild lässt sich nicht öffnen. Versuche ein JPEG oder PNG.')
    }
  }
  return (
    <section className="card">
      <h2>Profilbild</h2>
      {img ? (
        <Cropper
          img={img}
          done={(s) => {
            if (s) void saveSet({ ava: s })
            setImg(null)
          }}
          fail={setMsg}
        />
      ) : (
        <>
          <div className="row" style={{ gap: 16 }}>
            <span className={`avabig${ava ? '' : ' none'}`}>
              <Avatar s={76} />
            </span>
            <div className="stack grow">
              <label className="sec filebtn">
                {isPhoto(ava) ? 'Anderes Foto' : 'Foto wählen'}
                <input
                  type="file"
                  accept="image/*"
                  aria-label="Foto wählen"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    e.target.value = ''
                    if (f) void load(f)
                  }}
                />
              </label>
              {ava && (
                <button className="sm mu" onClick={() => void saveSet({ ava: '' })}>
                  Bild entfernen
                </button>
              )}
            </div>
          </div>
          <div className="avas" role="group" aria-label="Tier als Profilbild">
            {AVATARS.map(([a, l]) => (
              <button
                key={a}
                aria-label={l}
                title={l}
                aria-pressed={ava === a}
                onClick={() => void saveSet({ ava: a })}
              >
                <Animal a={a} s={44} />
              </button>
            ))}
          </div>
          <p className="sm mu">Gilt nur in dieser App, unabhängig von deinem Microsoft- oder GitHub-Konto.</p>
        </>
      )}
      {msg && (
        <p className="sm err" role="alert">
          {msg}
        </p>
      )}
    </section>
  )
}

const VIEW = 220
function Cropper({
  img,
  done,
  fail,
}: {
  img: ImageBitmap
  done: (s?: string) => void
  fail: (m: string) => void
}) {
  const cv = useRef<HTMLCanvasElement>(null),
    [c, setC] = useState<Crop>({ x: 0.5, y: img.height > img.width ? 0.4 : 0.5, zoom: 1 })
  useEffect(() => paint(cv.current!, img, c), [img, c])
  const move = (dx: number, dy: number) =>
    setC((c) => {
      const a = area(img.width, img.height, c),
        k = a.s / VIEW,
        n = area(img.width, img.height, {
          ...c,
          x: (a.x + a.s / 2 - dx * k) / img.width,
          y: (a.y + a.s / 2 - dy * k) / img.height,
        })
      return { ...c, x: (n.x + n.s / 2) / img.width, y: (n.y + n.s / 2) / img.height }
    })
  return (
    <div className="stack" style={{ alignItems: 'center' }}>
      <canvas
        ref={cv}
        className="crop"
        width={VIEW * 2}
        height={VIEW * 2}
        style={{ width: VIEW, height: VIEW }}
        tabIndex={0}
        role="img"
        aria-label="Ausschnitt, mit Pfeiltasten verschieben"
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => e.buttons && move(e.movementX, e.movementY)}
        onKeyDown={(e) => {
          const d = { ArrowLeft: [10, 0], ArrowRight: [-10, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] }[e.key]
          if (!d) return
          e.preventDefault()
          move(d[0], d[1])
        }}
      />
      <span className="sm mu">Zum Verschieben ziehen</span>
      <input
        type="range"
        aria-label="Vergrößern"
        min={1}
        max={4}
        step={0.05}
        value={c.zoom}
        style={{ width: VIEW, accentColor: 'var(--btn)' }}
        onChange={(e) => setC({ ...c, zoom: +e.target.value })}
      />
      <div className="row" style={{ width: '100%' }}>
        <button className="sec grow" onClick={() => done()}>
          Abbrechen
        </button>
        <button
          className="main grow"
          style={{ minHeight: 46 }}
          onClick={() => {
            try {
              done(shrink(img, c))
            } catch (e) {
              fail(e instanceof Error ? e.message : 'Das Foto konnte nicht gespeichert werden.')
            }
          }}
        >
          Übernehmen
        </button>
      </div>
    </div>
  )
}
