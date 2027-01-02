import type { ReactNode } from 'react'

/** Fortschritt als Ring, von 0 bis 1. Der Inhalt steht in der Mitte. */
export function Ring({ v, s = 104, children }: { v: number; s?: number; children: ReactNode }) {
  const w = s / 11,
    r = (s - w) / 2,
    u = 2 * Math.PI * r,
    x = Math.min(1, Math.max(0, v))
  return (
    <div className="ring" style={{ width: s, height: s }}>
      <svg width={s} height={s} aria-hidden="true">
        <circle cx={s / 2} cy={s / 2} r={r} strokeWidth={w} stroke="var(--s2)" />
        {x > 0 && (
          <circle
            className="voll"
            cx={s / 2}
            cy={s / 2}
            r={r}
            strokeWidth={w}
            stroke={x >= 1 ? 'var(--ok)' : 'var(--acc)'}
            strokeLinecap="round"
            strokeDasharray={`${u * x} ${u}`}
            style={{ ['--u' as string]: u }}
          />
        )}
      </svg>
      <div>{children}</div>
    </div>
  )
}
