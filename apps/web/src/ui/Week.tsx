import { DAY, dayOf, type St } from '../logic/core'

/** Die letzten sieben Tage: an welchen gelernt wurde */
export function Week({ st }: { st: St }) {
  const now = Date.now(),
    days = Array.from({ length: 7 }, (_, i) => now - (6 - i) * DAY),
    da = days.map((t) => st.days.has(dayOf(t)))
  return (
    <div
      className="week"
      role="img"
      aria-label={`An ${da.filter(Boolean).length} der letzten 7 Tage gelernt`}
    >
      {days.map((t, i) => (
        <span key={t} className={da[i] ? 'an' : ''}>
          <i>
            {da[i] && (
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.5"
              >
                <path d="M5 13l4.500 4.500L19 7" />
              </svg>
            )}
          </i>
          {i === 6 ? 'heute' : new Date(t).toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '')}
        </span>
      ))}
    </div>
  )
}
