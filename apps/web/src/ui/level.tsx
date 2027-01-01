import { useMemo } from 'react'
import { date } from './charts'
import { DAY, forecast, level, type Fc, type Lvl } from '../logic/core'
import { useApp } from '../services/store'
import { lvl } from './ui'

export const Steps = ({ l }: { l: Lvl }) => (
  <div className="steps" role="img" aria-label={`HSK-Stand ${lvl(l.score)}`}>
    {[1, 2, 3, 4, 5, 6, 7].map((k) => (
      <span key={k} style={k === l.next ? { color: 'var(--tx)' } : undefined}>
        <div className="bar">
          <i style={{ width: `${k <= l.L ? 100 : k === l.next ? (l.score - l.L) * 100 : 0}%` }} />
        </div>
        {k === 7 ? '7–9' : k}
      </span>
    ))}
  </div>
)

export const useLevel = () => {
  const a = useApp()
  return useMemo(
    () => ({ l: level(a.st, a.d, Date.now()), fc: forecast(a.evs, a.d, a.st, Date.now()) }),
    [a.evs, a.d, a.st],
  )
}
export const etaText = (l: Lvl, fc: Fc, k = 1) =>
  fc.eta
    ? `HSK ${l.next === 7 ? '7–9' : l.next} am ${date(Date.now() + (fc.eta.days * DAY) / k)}`
    : fc.readyDay
      ? `Prognose ab ${date(fc.readyDay * DAY)}`
      : 'Noch keine Prognose'
