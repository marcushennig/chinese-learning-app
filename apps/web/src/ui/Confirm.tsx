import { useEffect, useState } from 'react'

/** Löschen mit Rückfrage am selben Knopf. Nach ein paar Sekunden gilt er wieder als nicht gedrückt. */
export function Confirm({ t, sure, run }: { t: string; sure: string; run: () => void }) {
  const [on, set] = useState(false)
  useEffect(() => {
    if (!on) return
    const x = setTimeout(() => set(false), 5000)
    return () => clearTimeout(x)
  }, [on])
  return (
    <button
      type="button"
      className={`sec grow${on ? ' err' : ''}`}
      onClick={() => {
        set(!on)
        if (on) run()
      }}
    >
      {on ? sure : t}
    </button>
  )
}
