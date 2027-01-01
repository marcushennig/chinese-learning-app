// Ansichten liegen im Browserverlauf, damit „Zurück“ in der App bleibt.
import { useCallback, useEffect, useState } from 'react'
import type { Go, View } from '../ui/ui'

// find: Die Wortsuche liegt offen über der Ansicht und hat einen eigenen Eintrag, damit „Zurück“ sie schließt.
type Entry = { view: View; prev?: View; y?: number; find?: boolean }
const VIEWS =
  'home dict stats more learn place read gram family word text lesson topic drill comics comic'.split(' ')
const entry = (): Entry | null => {
  const s = history.state as Entry | null
  return s && VIEWS.includes(s.view?.v) ? s : null
}
export const same = (a?: View, b?: View) => !!a && !!b && JSON.stringify(a) === JSON.stringify(b)

export function useNav(): { view: View; go: Go; find: boolean; setFind: (on: boolean) => void } {
  const [view, setView] = useState<View>(() => entry()?.view ?? { v: 'home' }),
    [find, show] = useState(() => !!entry()?.find)
  useEffect(() => {
    history.scrollRestoration = 'manual'
    const pop = () => {
      const e = entry()
      setView(e?.view ?? { v: 'home' })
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
      setView(v)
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
    setView(v)
    scrollTo(0, 0)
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
  return { view, go, find, setFind }
}
