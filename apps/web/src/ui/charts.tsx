import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { BINS, calibration, curve, DAY, type Fc, type St } from '../logic/core'
const de = (x: number, n = 1) => x.toFixed(n).replace('.', ',')
export const date = (t: number) =>
  new Date(t).toLocaleDateString('de-DE', {
    day: 'numeric',
    month: 'short',
    ...(Math.abs(t - Date.now()) > 300 * DAY ? { year: 'numeric' as const } : {}),
  })
const path = (f: (u: number) => [number, number], n = 48) =>
  Array.from({ length: n + 1 }, (_, i) => f(i / n))
    .map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join('')

/** Zeichnet in echter Breite, damit Schrift und Linien auf jedem Bildschirm gleich groß bleiben. */
function Chart({ h, label, children }: { h: number; label: string; children: (w: number) => ReactNode }) {
  const box = useRef<HTMLDivElement>(null),
    [w, setW] = useState(318)
  useLayoutEffect(() => {
    const el = box.current!,
      fit = () => el.clientWidth && setW(Math.max(240, el.clientWidth))
    fit()
    const o = new ResizeObserver(fit)
    o.observe(el)
    return () => o.disconnect()
  }, [])
  return (
    <div ref={box} className="chbox" style={{ height: h }}>
      <svg className="ch" width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label}>
        {children(w)}
      </svg>
    </div>
  )
}
/** Beschriftungen der Zeitachse: bleiben im Bild und überdecken sich nicht; frühere Einträge gehen vor. */
export function place(l: { x: number; s: string }[], lo: number, hi: number, ch = 7.3) {
  const out: { x: number; s: string }[] = []
  for (const { x, s } of l) {
    const half = (s.length * ch) / 2,
      at = Math.min(hi - half, Math.max(lo + half, x))
    if (out.every((o) => Math.abs(o.x - at) > half + (o.s.length * ch) / 2 + 8)) out.push({ x: at, s })
  }
  return out
}

/** Eigene Position auf der Vergessenskurve; gestrichelt: Verlauf nach einer richtigen Antwort heute. */
export function Forget({
  t,
  S,
  S2,
  now,
  h = 188,
}: {
  t: number
  S: number
  S2?: number
  now: number
  h?: number
}) {
  // Gerade erst geübt: Beide Kurven liegen aufeinander, dann reicht eine.
  const next = S2 && t >= 0.5 ? S2 : undefined,
    span = Math.max(2.2 * S, t * 1.25, next ? Math.min(t + next * 1.15, 6 * S) : 0, 2),
    lo = Math.max(0, Math.min(0.7, Math.floor(curve(span, S) * 10) / 10)),
    grid = lo < 0.5 ? 0.2 : 0.1,
    r = curve(t, S),
    ticks = Array.from({ length: Math.floor((1 - lo) / grid + 1e-6) + 1 }, (_, i) => 1 - i * grid),
    due = next ? t + next : S,
    ahead = due > t && due < span // Überfällig: Der Termin liegt zurück und hilft hier nicht
  return (
    <>
      <Chart h={h} label={`Heute weißt du es zu ${Math.round(r * 100)} Prozent`}>
        {(w) => {
          const L = 46,
            R = w - 10,
            T = 26,
            B = h - 28,
            X = (d: number) => L + (d / span) * (R - L),
            Y = (v: number) => T + ((1 - v) / (1 - lo)) * (B - T),
            now_ = path((u) => [X(u * span), Y(curve(u * span, S))]),
            left = X(t) < L + 34
          return (
            <>
              {ticks.map((v) => (
                <g key={v}>
                  <path d={`M${L} ${Y(v)}H${R}`} stroke="var(--line)" />
                  <text x={L - 10} y={Y(v) + 4} textAnchor="end">
                    {Math.round(v * 100)} %
                  </text>
                </g>
              ))}
              <path d={`M${L} ${Y(0.9)}H${R}`} stroke="var(--mu)" strokeDasharray="2 4" />
              <path d={`${now_}V${B}H${L}Z`} fill="var(--acc)" fillOpacity="0.08" />
              <path d={now_} fill="none" stroke="var(--tx)" strokeWidth="2" />
              {next && (
                <>
                  <path
                    d={`M${X(t)} ${Y(r)}V${Y(1)}`}
                    stroke="var(--acc)"
                    strokeDasharray="4 4"
                    strokeWidth="1.5"
                  />
                  <path
                    d={path((u) => [X(t + u * (span - t)), Y(curve(u * (span - t), next))])}
                    fill="none"
                    stroke="var(--acc)"
                    strokeDasharray="5 4"
                    strokeWidth="2"
                  />
                </>
              )}
              {ahead && (
                <circle cx={X(due)} cy={Y(0.9)} r="4" fill="var(--s1)" stroke="var(--acc)" strokeWidth="2" />
              )}
              <circle cx={X(t)} cy={Y(r)} r="6" fill="var(--acc)" stroke="var(--s1)" strokeWidth="2" />
              <text
                className="l"
                x={X(t) + (left && r > 0.97 ? 12 : 0)}
                y={(left && r > 0.97) || Y(r) + 24 > B - 4 ? Y(r) - 12 : Y(r) + 24}
                textAnchor={left ? 'start' : 'middle'}
              >
                {Math.round(r * 100)} %
              </text>
              {place(
                [
                  { x: X(t), s: 'heute' },
                  ...(ahead ? [{ x: X(due), s: date(now + (due - t) * DAY) }] : []),
                  { x: R, s: date(now + (span - t) * DAY) },
                ],
                L,
                R,
              ).map((q) => (
                <text key={q.s} x={q.x} y={h - 8} textAnchor="middle">
                  {q.s}
                </text>
              ))}
            </>
          )
        }}
      </Chart>
      {next && (
        <div className="legend sm mu">
          <span>
            <i /> ohne Üben
          </span>
          <span>
            <i className="d" /> wenn du es heute richtig hast
          </span>
        </div>
      )}
    </>
  )
}

export function Calib({ st }: { st: St }) {
  const pts = calibration(st),
    H = 200,
    Y = (r: number) => 12 + ((1 - r) / 0.5) * (H - 54)
  const chi = pts.reduce((a, p) => a + ((p.r - p.m) / p.sig) ** 2, 0)
  if (pts.length < 2)
    return (
      <p className="sm mu">
        Die Kurve erscheint, sobald genug Karten nach mindestens einem Tag wiederholt wurden. Bisher:{' '}
        {st.calib.length} Antworten.
      </p>
    )
  return (
    <>
      <Chart h={H} label="Gemessene Erinnerung gegen das Modell">
        {(w) => {
          const X = (x: number) => 46 + (x / BINS.at(-1)!) * (w - 56)
          return (
            <>
              {[1, 0.9, 0.8, 0.7, 0.6, 0.5].map((v) => (
                <g key={v}>
                  <path d={`M46 ${Y(v)}H${w - 10}`} stroke="var(--line)" />
                  <text x="36" y={Y(v) + 4} textAnchor="end">
                    {Math.round(v * 100)} %
                  </text>
                </g>
              ))}
              <path
                d={path((u) => [X(u * 4), Y(curve(u * 4, 1))])}
                fill="none"
                stroke="var(--tx)"
                strokeWidth="1.8"
              />
              {pts.map((p) => (
                <g key={p.x}>
                  <path
                    d={`M${X(p.x)} ${Y(Math.min(1, p.r + p.sig))}V${Y(Math.max(0.5, p.r - p.sig))}`}
                    stroke="var(--acc)"
                    strokeWidth="2"
                  />
                  <circle cx={X(p.x)} cy={Y(Math.max(0.5, p.r))} r="4.5" fill="var(--acc)" />
                </g>
              ))}
              {[0, 1, 2, 3, 4].map((v) => (
                <text key={v} x={X(v)} y={H - 22} textAnchor="middle">
                  {v}
                </text>
              ))}
              <text x={w - 10} y={H - 4} textAnchor="end">
                Zeit seit der letzten Antwort, t / S
              </text>
            </>
          )
        }}
      </Chart>
      <div className="between mono sm">
        <span>
          χ² = {de(chi)} bei {pts.length} Punkten
        </span>
        <span className="mu">n = {pts.reduce((a, p) => a + p.n, 0)}</span>
      </div>
    </>
  )
}

export function LevelChart({ fc, today, target }: { fc: Fc; today: number; target: number }) {
  if (fc.hist.length < 2) return null
  const h0 = fc.hist.at(-1)!.h,
    d0 = fc.hist[0].day,
    e = fc.eta,
    end = e ? today + e.days + e.sig : today
  const lo = Math.floor(Math.min(...fc.hist.map((p) => p.h)) * 2) / 2,
    hi = Math.max(target, lo + 0.5)
  const H = 190,
    Y = (h: number) => 12 + ((hi - h) / (hi - lo)) * (H - 42)
  const ticks = Array.from({ length: Math.round((hi - lo) * 2) + 1 }, (_, i) => lo + i / 2),
    step = Math.ceil(fc.hist.length / 40)
  return (
    <Chart h={H} label="Verlauf des HSK-Stands">
      {(w) => {
        const X = (d: number) => 36 + ((d - d0) / Math.max(1, end - d0)) * (w - 50)
        return (
          <>
            {ticks.map((v) => (
              <g key={v}>
                <path d={`M36 ${Y(v)}H${w - 10}`} stroke="var(--line)" />
                <text x="30" y={Y(v) + 4} textAnchor="end">
                  {de(v)}
                </text>
              </g>
            ))}
            {e && (
              <>
                <path
                  d={`M${X(today)} ${Y(h0)}L${X(today + Math.max(0, e.days - e.sig))} ${Y(target)}H${X(Math.min(end, today + e.days + e.sig))}Z`}
                  fill="var(--acc)"
                  fillOpacity="0.16"
                />
                <path
                  d={`M${X(today)} ${Y(h0)}L${X(today + e.days)} ${Y(target)}`}
                  stroke="var(--acc)"
                  strokeDasharray="5 4"
                  strokeWidth="1.8"
                />
              </>
            )}
            {fc.hist
              .filter((_, i) => i % step === 0 || i === fc.hist.length - 1)
              .map((p) => (
                <circle key={p.day} cx={X(p.day)} cy={Y(p.h)} r="3" fill="var(--acc)" />
              ))}
            <text x="36" y={H - 6}>
              {date(d0 * DAY)}
            </text>
            {e && (
              <text x={w - 10} y={H - 6} textAnchor="end">
                {date((today + e.days) * DAY)}
              </text>
            )}
          </>
        )
      }}
    </Chart>
  )
}

export function Hist({ ms }: { ms: number[] }) {
  const b = Array(9).fill(0) as number[]
  ms.forEach((m) => b[Math.min(8, Math.floor(m / 1000))]++)
  const mx = Math.max(...b, 1)
  return (
    <Chart h={138} label="Verteilung der Antwortzeiten in Sekunden">
      {(w) => {
        const s = w / 9
        return (
          <>
            {b.map((v, i) => (
              <g key={i}>
                <rect
                  x={i * s + 2}
                  y={112 - (v / mx) * 96}
                  width={s - 4}
                  height={(v / mx) * 96}
                  rx="3"
                  fill={i === 8 ? 'var(--err)' : 'var(--mu)'}
                />
                <text x={i * s + s / 2} y="130" textAnchor="middle">
                  {i === 8 ? '8+' : `${i}–${i + 1}`}
                </text>
              </g>
            ))}
          </>
        )
      }}
    </Chart>
  )
}
