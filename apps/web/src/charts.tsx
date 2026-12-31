import { BINS, calibration, curve, DAY, type Fc, type St } from './core'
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

/** Eigene Position auf der Vergessenskurve; gestrichelt: Verlauf nach einer richtigen Antwort heute. */
export function Forget({ t, S, S2, now }: { t: number; S: number; S2?: number; now: number }) {
  const span = Math.max(3 * S, t * 1.4, S2 ? Math.min(t + S2 * 1.1, 6 * S) : 0, 2),
    lo = Math.min(0.7, Math.floor(curve(span, S) * 10) / 10)
  const X = (d: number) => 42 + (d / span) * 266,
    Y = (r: number) => 12 + ((1 - r) / (1 - lo)) * 130,
    r = curve(t, S)
  const ticks = Array.from({ length: Math.round((1 - lo) * 10) + 1 }, (_, i) => 1 - i / 10)
  const back = S2 && t + S2 < span ? t + S2 : null
  return (
    <svg
      className="ch"
      viewBox="0 0 318 172"
      role="img"
      aria-label={`Heute weißt du es zu ${Math.round(r * 100)} Prozent`}
    >
      {ticks.map((v) => (
        <g key={v}>
          <path
            d={`M42 ${Y(v)}H308`}
            stroke={Math.abs(v - 0.9) < 0.01 ? 'var(--mu)' : 'var(--line)'}
            strokeDasharray={Math.abs(v - 0.9) < 0.01 ? '2 4' : undefined}
          />
          <text x="36" y={Y(v) + 4} textAnchor="end">
            {Math.round(v * 100)}%
          </text>
        </g>
      ))}
      <path
        d={path((u) => [X(u * span), Y(curve(u * span, S))])}
        fill="none"
        stroke="var(--tx)"
        strokeWidth="1.8"
      />
      {S2 && (
        <>
          <path d={`M${X(t)} ${Y(r)}V${Y(1)}`} stroke="var(--acc)" strokeDasharray="4 4" strokeWidth="1.5" />
          <path
            d={path((u) => [X(t + u * (span - t)), Y(curve(u * (span - t), S2))])}
            fill="none"
            stroke="var(--acc)"
            strokeDasharray="5 4"
            strokeWidth="1.8"
          />
        </>
      )}
      {back && (
        <>
          <circle cx={X(back)} cy={Y(0.9)} r="4" fill="var(--s1)" stroke="var(--acc)" strokeWidth="2" />
          <text x={Math.min(290, X(back))} y="164" textAnchor="middle">
            {date(now + S2! * DAY)}
          </text>
        </>
      )}
      <circle cx={X(t)} cy={Y(r)} r="7" fill="var(--acc)" stroke="var(--s1)" strokeWidth="2" />
      <text
        className="l"
        x={X(t) < 100 ? X(t) + 12 : X(t) - 10}
        y={X(t) < 100 ? Y(r) - 10 : Y(r) + 22}
        textAnchor={X(t) < 100 ? 'start' : 'end'}
      >
        {Math.round(r * 100)}%
      </text>
      <text x={Math.max(58, X(t))} y="164" textAnchor="middle">
        heute
      </text>
    </svg>
  )
}

export function Calib({ st }: { st: St }) {
  const pts = calibration(st),
    X = (x: number) => 42 + (x / BINS.at(-1)!) * 266,
    Y = (r: number) => 12 + ((1 - r) / 0.5) * 140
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
      <svg className="ch" viewBox="0 0 318 188" role="img" aria-label="Gemessene Erinnerung gegen das Modell">
        {[1, 0.9, 0.8, 0.7, 0.6, 0.5].map((v) => (
          <g key={v}>
            <path d={`M42 ${Y(v)}H308`} stroke="var(--line)" />
            <text x="36" y={Y(v) + 4} textAnchor="end">
              {Math.round(v * 100)}%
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
          <text key={v} x={X(v)} y="168" textAnchor="middle">
            {v}
          </text>
        ))}
        <text x="308" y="185" textAnchor="end">
          t / S
        </text>
      </svg>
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
  const X = (d: number) => 36 + ((d - d0) / Math.max(1, end - d0)) * 268,
    Y = (h: number) => 12 + ((hi - h) / (hi - lo)) * 140
  const ticks = Array.from({ length: Math.round((hi - lo) * 2) + 1 }, (_, i) => lo + i / 2),
    step = Math.ceil(fc.hist.length / 40)
  return (
    <svg className="ch" viewBox="0 0 318 180" role="img" aria-label="Verlauf des HSK-Stands">
      {ticks.map((v) => (
        <g key={v}>
          <path d={`M36 ${Y(v)}H308`} stroke="var(--line)" />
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
      <text x="36" y="172">
        {date(d0 * DAY)}
      </text>
      {e && (
        <text x="308" y="172" textAnchor="end">
          {date((today + e.days) * DAY)}
        </text>
      )}
    </svg>
  )
}

export function Hist({ ms }: { ms: number[] }) {
  const b = Array(9).fill(0) as number[]
  ms.forEach((m) => b[Math.min(8, Math.floor(m / 1000))]++)
  const mx = Math.max(...b, 1)
  return (
    <svg
      className="ch"
      viewBox="0 0 318 138"
      role="img"
      aria-label="Verteilung der Antwortzeiten in Sekunden"
    >
      {b.map((v, i) => (
        <g key={i}>
          <rect
            x={6 + i * 34}
            y={112 - (v / mx) * 96}
            width="30"
            height={(v / mx) * 96}
            rx="3"
            fill={i === 8 ? 'var(--err)' : 'var(--mu)'}
          />
          <text x={21 + i * 34} y="130" textAnchor="middle">
            {i === 8 ? '8+' : `${i}–${i + 1}`}
          </text>
        </g>
      ))}
    </svg>
  )
}
