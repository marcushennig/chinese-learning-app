// Ansichten liegen im Browserverlauf, damit „Zurück“ in der App bleibt.
import { useCallback, useEffect, useState } from 'react'
import { same, VIEWS, type View } from '../logic/spot'
import { current, enter } from '../services/spot'
import type { Go } from '../ui/ui'

// find: Die Wortsuche liegt offen über der Ansicht und hat einen eigenen Eintrag, damit „Zurück“ sie schließt.
type Entry = { view: View; prev?: View; y?: number; find?: boolean }
const entry = (): Entry | null => {
  const s = history.state as Entry | null
  return s && VIEWS.includes(s.view?.v) ? s : null
}

/** Solange gesetzt, verlässt „Zurück“ die Ansicht nicht, sondern ruft nur diese Funktion. */
let sperre: (() => void) | null = null
export const setSperre = (f: (() => void) | null) => void (sperre = f)

/** jump öffnet eine gemerkte Stelle, ohne dass „Zurück“ aus der App führt. */
type Nav = {
  view: View
  go: Go
  jump: (v: View, prev?: View) => void
  find: boolean
  setFind: (on: boolean) => void
}
export function useNav(): Nav {
  const [view, show0] = useState<View>(() => {
      const e = entry(),
        v = e?.view ?? { v: 'home' as const }
      enter(v, e?.prev)
      return v
    }),
    // Erst den Platz vorbereiten, dann zeichnen: Die Ansicht findet so ihren gemerkten Stand vor.
    setView = useCallback((v: View, prev?: View) => {
      enter(v, prev)
      show0(v)
    }, []),
    [find, show] = useState(() => !!entry()?.find)
  useEffect(() => {
    history.scrollRestoration = 'manual'
    const pop = () => {
      const e = entry()
      if (sperre) {
        const s = current()
        history.pushState({ view: s.view, prev: s.prev } satisfies Entry, '')
        return sperre()
      }
      setView(e?.view ?? { v: 'home' }, e?.prev)
      show(!!e?.find)
      requestAnimationFrame(() => scrollTo(0, e?.y ?? 0))
    }
    addEventListener('popstate', pop)
    return () => removeEventListener('popstate', pop)
  }, [])
  const go = useCallback<Go>((v) => {
    const now: Entry = entry() ?? { view: { v: 'home' } }
    if (now.find) {
      // Aus der Suche heraus ersetzt die neue Ansicht den Eintrag der Suche.
      if (same(now.view, v)) return history.back()
      history.replaceState({ view: v, prev: now.view } satisfies Entry, '')
      show(false)
      setView(v, now.view)
      return scrollTo(0, 0)
    }
    if (same(now.view, v)) return scrollTo(0, 0)
    // Führt der Weg dorthin zurück, wo man herkam, wird der Verlauf nicht länger.
    if (same(now.prev, v)) return history.back()
    try {
      history.replaceState({ ...now, y: scrollY }, '')
      history.pushState({ view: v, prev: now.view } satisfies Entry, '')
    } catch {
      /* eingebettete Vorschau ohne Verlauf */
    }
    setView(v, now.view)
    scrollTo(0, 0)
  }, [])
  const jump = useCallback((v: View, prev?: View) => {
    const now = entry()
    if (!same(now?.view, v))
      try {
        if (!now && v.v !== 'home') {
          history.replaceState({ view: prev ?? { v: 'home' } } satisfies Entry, '')
          history.pushState({ view: v, prev: prev ?? { v: 'home' } } satisfies Entry, '')
        } else if (!now) history.replaceState({ view: v } satisfies Entry, '')
        else history.pushState({ view: v, prev: now.view } satisfies Entry, '')
      } catch {
        /* eingebettete Vorschau ohne Verlauf */
      }
    show(false)
    setView(v, prev)
  }, [])
  const setFind = useCallback((on: boolean) => {
    const now: Entry = entry() ?? { view: { v: 'home' } }
    if (!!now.find === on) return show(on)
    if (!on) return history.back()
    try {
      history.replaceState({ ...now, y: scrollY }, '')
      history.pushState({ ...now, y: scrollY, find: true } satisfies Entry, '')
    } catch {
      /* eingebettete Vorschau ohne Verlauf */
    }
    show(true)
  }, [])
  return { view, go, jump, find, setFind }
}
