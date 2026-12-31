// Ansichten liegen im Browserverlauf, damit „Zurück“ in der App bleibt.
import { useCallback, useEffect, useState } from 'react'
import type { Go, View } from './ui'

type Entry = { view: View; prev?: View; y?: number }
const VIEWS = 'home dict stats more learn place read gram family word text lesson topic'.split(' ')
const entry = (): Entry | null => {
  const s = history.state as Entry | null
  return s && VIEWS.includes(s.view?.v) ? s : null
}
export const same = (a?: View, b?: View) => !!a && !!b && JSON.stringify(a) === JSON.stringify(b)

export function useNav(): [View, Go] {
  const [view, setView] = useState<View>(() => entry()?.view ?? { v: 'home' })
  useEffect(() => {
    history.scrollRestoration = 'manual'
    const pop = () => {
      const e = entry()
      setView(e?.view ?? { v: 'home' })
      requestAnimationFrame(() => scrollTo(0, e?.y ?? 0))
    }
    addEventListener('popstate', pop)
    return () => removeEventListener('popstate', pop)
  }, [])
  const go = useCallback<Go>((v) => {
    const now: Entry = entry() ?? { view: { v: 'home' } }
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
  return [view, go]
}
