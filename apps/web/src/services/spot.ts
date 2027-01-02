// Merkt sich, wo man gerade ist, und gibt es Ansichten beim Öffnen zurück. Speichern und Senden macht store.ts.
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  type RefObject,
} from 'react'
import { boxKey, FORMAT, leadsBack, pageKey, same, type Slot, type Spot, type View } from '../logic/spot'

const uid = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
const slot = (key: string): Slot => ({ key, id: uid().slice(0, 8), t0: Date.now(), fix: {}, vals: {} })
let dev = '',
  now: Spot = { n: FORMAT, dev, at: Date.now(), view: { v: 'home' }, box: null, page: null },
  live = false, // erst nach dem Laden wird gespeichert
  again = new Set<string>(), // wiederhergestellte Lesestellen, die noch angefahren werden
  notify = () => {}
const clocks = new Map<string, () => [string, number]>()

/** Aktueller Stand mit den laufenden Uhren */
export function current(): Spot {
  for (const [k, read] of clocks) {
    const [s, name] = k.split('|') as ['box' | 'page', string],
      at = now[s]
    if (at) at.vals[name] = read() as [string, unknown]
  }
  return { ...now, dev }
}
function changed() {
  if (!live) return
  now.at = Date.now()
  notify()
}
/** Setzt Gerätekennung und Meldung ein. Davor wird nichts gespeichert. */
export function connect(id: string, fn: () => void) {
  dev = id
  notify = fn
}
/** Übernimmt einen gespeicherten Stand. Ohne Stand bleibt die geöffnete Ansicht. */
export function install(s: Spot | null) {
  clocks.clear()
  if (s) {
    now = structuredClone({ ...s, dev })
    again = new Set([now.box?.id ?? '', now.page?.id ?? ''])
  } else {
    live = false
    enter(now.view, now.prev)
  }
  live = true
}
/** Wird vor jedem Wechsel der Ansicht gerufen, damit sie ihren Platz vorfindet. */
export function enter(view: View, prev?: View) {
  const b = boxKey(view),
    p = pageKey(view),
    moved = !same(view, now.view)
  if (b && now.box?.key !== b) now.box = slot(b)
  if (p && now.page?.key !== p) now.page = slot(p)
  else if (!p && now.page && !leadsBack(view, now.page.key)) now.page = null
  now.view = view
  now.prev = prev
  if (moved || (b && !live)) changed()
}
/** Übung beendet oder verworfen */
export function dropBox() {
  if (!now.box) return
  now.box = null
  changed()
}
/** Fertig: Gemerkt wird, was danach kommt, nicht „Geschafft“. */
export function finish(after: View = { v: 'home' }) {
  now.box = null
  now.view = after
  now.prev = undefined
  changed()
}
export const pendingBox = () => now.box

/** In welchem Fach eine Ansicht ihren Stand ablegt: Übung oder Lesestelle */
export const Keep = createContext<'box' | 'page'>('page')
function write(s: 'box' | 'page', id: string | undefined, name: string, tag: string, v: unknown) {
  const at = now[s]
  if (!at || at.id !== id) return
  at.vals[name] = [tag, v]
  changed()
}
/** Wie useState, aber der Wert übersteht Neuladen und Gerätewechsel. tag: gilt nur für diese Aufgabe. */
export function useKept<T>(name: string, init: T | (() => T), tag: string | number = '') {
  const s = useContext(Keep),
    t = String(tag),
    [, draw] = useReducer((n: number) => n + 1, 0),
    cur = useRef<{ t: string; id?: string; v: T } | null>(null)
  if (!cur.current || cur.current.t !== t) {
    const had = now[s]?.vals[name]
    cur.current = {
      t,
      id: now[s]?.id,
      v: had && had[0] === t ? (had[1] as T) : init instanceof Function ? init() : init,
    }
  }
  const set = useRef((n: T | ((v: T) => T)) => {
    const c = cur.current!
    c.v = n instanceof Function ? n(c.v) : n
    write(s, c.id, name, c.t, c.v)
    draw()
  })
  return [cur.current.v, set.current] as const
}
/** Einmal festgelegt, dann unveränderlich, zum Beispiel der Kartenstapel */
export function useFixed<T>(name: string, make: () => T): T {
  const s = useContext(Keep),
    v = useRef<{ v: T } | null>(null),
    made = useRef(false)
  if (!v.current) {
    const at = now[s]
    if (at && name in at.fix) v.current = { v: at.fix[name] as T }
    else {
      v.current = { v: make() }
      if (at) at.fix[name] = v.current.v
      made.current = !!at
    }
  }
  useEffect(() => {
    if (made.current) changed()
  }, [])
  return v.current.v
}
/** Für Nachgeladenes: gespeicherter Wert oder undefined, und einmaliges Setzen */
export function useLate<T>(name: string) {
  const s = useContext(Keep),
    id = useRef(now[s]?.id),
    [, draw] = useReducer((n: number) => n + 1, 0),
    v = useRef(now[s]?.fix[name] as T | undefined)
  const set = useRef((x: T) => {
    if (v.current !== undefined) return
    v.current = x
    const at = now[s]
    if (at && at.id === id.current) {
      at.fix[name] = x
      changed()
    }
    draw()
  })
  return [v.current, set.current] as const
}
/** Aktive Zeit einer Aufgabe. Pausen im Hintergrund und zwischen Geräten zählen nicht. */
export function useClock(name: string, tag: string | number = '') {
  const s = useContext(Keep),
    t = String(tag),
    st = useRef<{ t: string; sum: number; from: number | null } | null>(null)
  if (!st.current || st.current.t !== t) {
    const had = now[s]?.vals[name]
    st.current = { t, sum: had && had[0] === t ? Number(had[1]) || 0 : 0, from: Date.now() }
  }
  const ms = () => st.current!.sum + (st.current!.from === null ? 0 : Date.now() - st.current!.from)
  useEffect(() => {
    const k = `${s}|${name}`,
      read = (): [string, number] => [st.current!.t, ms()]
    clocks.set(k, read)
    const pause = () => {
      const c = st.current!
      if (document.visibilityState === 'hidden') {
        c.sum = ms()
        c.from = null
      } else c.from ??= Date.now()
    }
    document.addEventListener('visibilitychange', pause)
    return () => {
      document.removeEventListener('visibilitychange', pause)
      if (clocks.get(k) === read) clocks.delete(k)
    }
  }, [s, name])
  return ms
}
/** Lesestelle als Nummer des Absatzes oder Bildes. Auf einem anderen Bildschirm liegt sie woanders. */
export function usePos(box: RefObject<HTMLElement | null>, selector: string, ready: unknown = true) {
  const s = useContext(Keep),
    [pos, setPos] = useKept('pos', 0),
    moved = useRef(false),
    first = useRef(pos)
  useLayoutEffect(() => {
    const id = now[s]?.id
    if (moved.current || !id || !again.has(id)) return
    const el = first.current > 0 && box.current?.querySelectorAll(selector)[first.current]
    if (el) scrollTo(0, el.getBoundingClientRect().top + scrollY - 70)
  }, [ready]) // eslint-disable-line
  useEffect(() => {
    let wait: ReturnType<typeof setTimeout> | undefined
    const touch = () => (moved.current = true),
      look = () => {
        wait = undefined
        const all = [...(box.current?.querySelectorAll(selector) ?? [])],
          i = all.findIndex((e) => e.getBoundingClientRect().bottom > 90)
        if (i >= 0) setPos((p) => (p === i ? p : i))
      },
      scroll = () => {
        if (moved.current) wait ??= setTimeout(look, 300)
      },
      on = ['pointerdown', 'wheel', 'touchmove', 'keydown'] as const
    for (const e of on) addEventListener(e, touch, { passive: true })
    addEventListener('scroll', scroll, { passive: true })
    return () => {
      clearTimeout(wait)
      for (const e of on) removeEventListener(e, touch)
      removeEventListener('scroll', scroll)
    }
  }, []) // eslint-disable-line
}
/** Beginn der laufenden Übung */
export const started = () => now.box?.t0 ?? Date.now()
