// Die Stelle, an der man gerade ist: Ansicht, laufende Übung, Lesestelle. Kein Lernstand.
// Geht sie verloren, startet die App auf „Heute“. Antworten hängen nie davon ab.
import type { Ev } from './core'

export type View =
  | {
      v:
        | 'home'
        | 'dict'
        | 'more'
        | 'learn'
        | 'place'
        | 'read'
        | 'gram'
        | 'family'
        | 'comics'
        | 'chats'
        | 'tests'
        | 'quiz'
    }
  | { v: 'stats'; from?: View } // from: am Handy führt ein Knopf dorthin zurück
  | { v: 'word'; z: string; from: View }
  | { v: 'text'; x: string; from: View }
  | { v: 'comic'; c: string; from: View }
  | { v: 'voices'; c: string }
  | { v: 'chat'; c: string; from: View }
  | { v: 'lesson'; g: string; from: View }
  | { v: 'topic'; t: string }
  | { v: 'drill'; d: 'say' | 'tone' | 'pair' }
export const VIEWS =
  'home dict stats more learn place read gram family word text lesson topic drill comics comic voices chats chat tests quiz'.split(
    ' ',
  )
export const same = (a?: View | null, b?: View | null) =>
  !!a && !!b && JSON.stringify(a) === JSON.stringify(b)

/** fix ändert sich während der Übung nicht (Kartenstapel). vals: Name, dazu Marke und Wert. */
export type Slot = {
  key: string
  id: string
  t0: number
  fix: Record<string, unknown>
  vals: Record<string, [string, unknown]>
}
/** box: laufende Übung. page: Stelle in der Ansicht, die gerade gelesen wird. at: letzte Änderung. */
export type Spot = {
  n: number
  dev: string
  at: number
  view: View
  prev?: View
  box: Slot | null
  page: Slot | null
}
export const FORMAT = 1
export const MAX = 20000
/** Danach sind andere Karten fällig. Die Übung wird dann angeboten, aber nicht mehr von selbst geöffnet. */
export const OLD = 86400000

/** Übungen behalten ihren Stand, bis sie beendet werden. */
export const boxKey = (v: View) =>
  v.v === 'learn' || v.v === 'quiz' ? v.v : v.v === 'drill' ? `drill:${v.d}` : null
export const pageKey = (v: View) =>
  v.v === 'text'
    ? `text:${v.x}`
    : v.v === 'comic' || v.v === 'chat'
      ? `${v.v}:${v.c}`
      : v.v === 'lesson'
        ? `lesson:${v.g}`
        : v.v === 'place'
          ? 'place'
          : null
/** Wer aus einem Text ein Wort nachschlägt, kommt an dieselbe Stelle zurück. */
export const leadsBack = (v: View, key: string): boolean =>
  'from' in v && !!v.from && (pageKey(v.from) === key || leadsBack(v.from, key))
export const boxView = (key: string): View | null =>
  key === 'learn' || key === 'quiz'
    ? { v: key }
    : /^drill:(say|tone|pair)$/.test(key)
      ? { v: 'drill', d: key.slice(6) as 'say' }
      : null
/** Kennung des unveränderlichen Teils. Er wächst nur, wenn etwas nachgeladen wird. */
export const fixId = (b: Slot) => `${b.id}.${Object.keys(b.fix).length}`

const obj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const viewOk = (v: unknown, deep = 0): v is View => {
  if (!obj(v) || deep > 6 || typeof v.v !== 'string' || !VIEWS.includes(v.v)) return false
  const s = (k: string) => typeof v[k] === 'string',
    from = () => viewOk(v.from, deep + 1)
  if (v.v === 'stats') return v.from === undefined || from()
  if (v.v === 'word') return s('z') && from()
  if (v.v === 'text') return s('x') && from()
  if (v.v === 'comic' || v.v === 'chat') return s('c') && from()
  if (v.v === 'voices') return s('c')
  if (v.v === 'lesson') return s('g') && from()
  if (v.v === 'topic') return s('t')
  if (v.v === 'drill') return ['say', 'tone', 'pair'].includes(v.d as string)
  return true
}
const slotOk = (s: unknown): s is Slot =>
  obj(s) &&
  typeof s.key === 'string' &&
  typeof s.id === 'string' &&
  Number.isFinite(s.t0) &&
  obj(s.fix) &&
  obj(s.vals) &&
  Object.values(s.vals).every((x) => Array.isArray(x) && x.length === 2 && typeof x[0] === 'string')

/** Nimmt nur an, womit diese Fassung umgehen kann. has: Gibt es Text, Folge, Lektion noch? */
export function checkSpot(x: unknown, has: (v: View) => boolean = () => true): Spot | null {
  if (!obj(x) || x.n !== FORMAT || typeof x.dev !== 'string' || !Number.isFinite(x.at) || !viewOk(x.view))
    return null
  const box = slotOk(x.box) && boxView(x.box.key) ? x.box : null,
    page = slotOk(x.page) ? x.page : null,
    view = x.view as View
  if (!has(view) || (boxKey(view) && box?.key !== boxKey(view)))
    return box ? { n: FORMAT, dev: x.dev, at: x.at as number, view: { v: 'home' }, box, page: null } : null
  return {
    n: FORMAT,
    dev: x.dev,
    at: x.at as number,
    view,
    ...(viewOk(x.prev) && has(x.prev) ? { prev: x.prev } : {}),
    box,
    page,
  }
}
/** Zu alt zum Weitermachen ohne Nachfrage: Start auf „Heute“, die Übung bleibt zum Fortsetzen da. */
export const aged = (s: Spot, now: number): Spot =>
  now - s.at > OLD && boxKey(s.view) ? { ...s, view: { v: 'home' }, prev: undefined, page: null } : s
/** Lohnt es sich, nach dem anderen Gerät zu fragen? */
export const worth = (s: Spot) => !!boxKey(s.view) || !!pageKey(s.view)
/** Für den Server: ohne Kartenstapel, wenn er ihn schon hat. Zu Großes wird auf die Ansicht gekürzt. */
export function pack(s: Spot, known: string | null): object {
  const slim = (b: Slot) => {
    const fid = fixId(b),
      { fix, ...rest } = b
    return fid === known ? { ...rest, fid } : { ...rest, fid, fix }
  }
  const full = { ...s, box: s.box && slim(s.box) }
  // Der Server setzt den Stapel wieder ein, deshalb zählt immer die volle Länge.
  if (JSON.stringify({ ...s, box: s.box && { ...s.box, fid: fixId(s.box) } }).length <= MAX) return full
  return { ...s, view: boxKey(s.view) ? { v: 'home' } : s.view, box: null, page: null }
}

/** Antworten dieser Einheit, auch von anderen Geräten. Zurückgenommenes zählt nicht. */
export function answered(evs: Ev[], since: number): Set<string> {
  const undone = new Set(evs.flatMap((e) => (e.k === 'undo' ? [e.x] : [])))
  return new Set(evs.flatMap((e) => (e.k === 'rev' && e.t >= since && !undone.has(e.id) ? [e.z] : [])))
}
/** Kartenstapel mit den Karten, die nach „Nochmal“ wieder eingereiht wurden. */
export function pile(cards: string[], extra: [number, string][]): string[] {
  const out = [...cards]
  for (const [at, z] of extra) out.splice(Math.min(out.length, at), 0, z)
  return out
}
