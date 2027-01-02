import Dexie, { type Table } from 'dexie'
import { useSyncExternalStore } from 'react'
import { loginUrl, NetworkError, readSession, validAccount, type Account } from './account'
import { oldPhotos, setsPicture, usable, valid, withoutPhoto } from '../../../api/src/events.js'
import { allTexts } from '../content/texts'
import { LESSONS, TOPICS } from '../content/lessons'
import { finde } from '../logic/comics'
import { chat } from '../logic/chats'
import type { Stimme } from '../logic/stimmen'
import { monday, picId, score, type RankRow } from '../logic/rank'
import { isPhoto } from '../logic/avatar'
import { extraSentences } from '../logic/sentences'
import { aged, boxKey, checkSpot, fixId, pack, same, worth, type Spot, type View } from '../logic/spot'
import { connect, current, install } from './spot'
import { parseLex, type Lex } from '../logic/text'
import {
  dayOf,
  defaults,
  extend,
  makeDict,
  replay,
  type Dict,
  type Ev,
  type Settings,
  type St,
} from '../logic/core'

type Row = Ev & { synced: 0 | 1 | 2 } // 0: offen, 1: gesichert, 2: vom Server abgelehnt
class Db extends Dexie {
  ev!: Table<Row, string>
  kv!: Table<{ k: string; v: unknown }, string>
  voice!: Table<Stimme, string>
  constructor(name: string) {
    super(name)
    this.version(1).stores({ ev: 'id, t, synced', kv: 'k' })
    this.version(2).stores({ voice: 'k, c' }) // eingesprochene Sprechblasen, nur auf diesem Gerät
  }
}
type Omitted<T> = T extends unknown ? Omit<T, 'id' | 't'> : never
export type NewEv = Omitted<Ev>
export type Sync = {
  state: 'off' | 'out' | 'ok' | 'busy' | 'error'
  user?: string
  at?: number
  open: number
  rejected?: number
  msg?: string
}
type Snap = {
  ready: boolean
  authError?: string
  fatal?: string
  offlineAuthUnavailable?: boolean
  d: Dict
  evs: Ev[]
  st: St
  set: Settings
  sync: Sync
  volatile: boolean
  rev: number
  opening: boolean // wartet kurz auf die Stelle vom anderen Gerät
  jump: { n: number; view: View; prev?: View } | null // dorthin wechselt die Oberfläche
  offer: Spot | null // Stelle eines anderen Geräts, während hier gearbeitet wird
}

export const DEMO = import.meta.env.MODE === 'demo'
let db: Db | null = null,
  snap = { ready: false, rev: 0, opening: false, jump: null, offer: null } as unknown as Snap
let account: Account | null = null,
  offlineAuthUnavailable = false
const ACCOUNT_KEY = 'hanzi.account'
function remembered(): Account | null {
  try {
    const raw = localStorage.getItem(ACCOUNT_KEY),
      value = raw && JSON.parse(raw)
    return validAccount(value) ? value : null
  } catch (e) {
    offlineAuthUnavailable = true
    console.warn('Offline-Anmeldung nicht verfügbar:', e)
    return null
  }
}
function remember(value: Account | null) {
  try {
    if (value) localStorage.setItem(ACCOUNT_KEY, JSON.stringify(value))
    else localStorage.removeItem(ACCOUNT_KEY)
  } catch (e) {
    offlineAuthUnavailable = true
    console.warn('Offline-Anmeldung nicht verfügbar:', e)
  }
}
const subs = new Set<() => void>()
const put = (p: Partial<Snap>) => {
  snap = { ...snap, ...p, rev: snap.rev + 1 }
  subs.forEach((f) => f())
}
export const useApp = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => snap,
  )
/** Aktueller Stand außerhalb der Oberfläche */
export const peek = () => snap
const uuid = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
const plainRow = ({ synced: _s, ...e }: Row) => e as Ev
/** Bei 2 wird einmal alles neu geholt: ältere Fassungen haben unbekannte Ereignisse übersprungen. */
const FORMAT = 2
/** Noch nicht gesichert. Im Speicher, damit beim Schließen der App ohne Umweg gesendet werden kann. */
const pending = new Map<string, Ev>()
let rejectedN = 0
const order = (a: Ev, b: Ev) => a.t - b.t || (a.id < b.id ? -1 : 1)

export async function boot() {
  try {
    await start()
  } catch (e) {
    console.error('Start fehlgeschlagen:', e)
    put({ fatal: e instanceof Error ? e.message : 'Unbekannter Fehler' })
  }
}
async function start() {
  if (!DEMO) {
    try {
      const session = await readSession()
      // Eine abgelaufene Sitzung sperrt das zuletzt angemeldete Konto nicht aus. Abmelden vergisst es.
      account =
        session.state === 'signed-in' ? session.account : session.state === 'signed-out' ? remembered() : null
      if (!account) {
        remember(null)
        return put({
          authError:
            session.state === 'uninvited'
              ? 'Dieses Konto ist nicht eingeladen.'
              : 'Bitte melde dich mit einem eingeladenen Konto an.',
        })
      }
      remember(account)
    } catch (e) {
      if (e instanceof NetworkError) account = remembered()
      if (!account)
        return put({
          authError:
            e instanceof NetworkError
              ? 'Keine Verbindung. Die erste Anmeldung braucht Internet.'
              : 'Der Anmeldestatus konnte nicht geprüft werden.',
        })
    }
    addEventListener('storage', (e) => {
      if (e.key === ACCOUNT_KEY) location.reload()
    })
  }
  const raw = (await import('../data/dict.json')).default as unknown as Parameters<typeof makeDict>[0]
  const d = makeDict(raw)
  d.sents.push(...extraSentences(d))
  let evs: Ev[] = [],
    set = defaults,
    at: number | undefined,
    volatile = false,
    saved: unknown = null
  pending.clear()
  try {
    const x = new Db(DEMO ? 'hanzi-demo' : `hanzi-user-${account!.id}`)
    // Manche Browser lassen das Öffnen ohne Fehler hängen. Dann ohne Speicher starten.
    const rows = await Promise.race([
      x.open().then(() => x.ev.toArray()),
      new Promise<never>((_, no) => setTimeout(() => no(new Error('Zeitlimit')), DEMO ? 2500 : 10000)),
    ])
    db = x
    for (const row of rows) if (row.synced === 0) pending.set(row.id, plainRow(row))
    rejectedN = rows.filter((r) => r.synced === 2).length
    evs = rows.map(plainRow).filter(usable).sort(order)
    extend(d, evs)
    set = { ...defaults, ...((await db.kv.get('settings'))?.v as Settings | undefined) }
    at = (await db.kv.get('syncedAt'))?.v as number | undefined
    saved = (await db.kv.get('spot'))?.v
    Object.assign(net, (await db.kv.get('net'))?.v ?? {})
    if ((await db.kv.get('format'))?.v !== FORMAT) net.cursor = 0
    else net.cursor ||= ((await db.kv.get('cursor'))?.v as number | undefined) ?? 0 // ältere Fassung
    device = ((await db.kv.get('device'))?.v as string | undefined) ?? ''
    if (!device) await db.kv.put({ k: 'device', v: (device = uuid().slice(0, 12)) })
    navigator.storage?.persist?.().catch(() => {})
  } catch {
    db = null
    volatile = true
  }
  device ||= uuid().slice(0, 12)
  const st = replay(evs, d)
  set = { ...set, ...st.set }
  const wait = !DEMO && set.resume && navigator.onLine !== false
  put({
    ready: true,
    opening: wait,
    authError: undefined,
    offlineAuthUnavailable,
    d,
    evs,
    st,
    set,
    volatile,
    sync: { state: DEMO ? 'off' : 'busy', user: account?.name, at, open: pending.size, rejected: rejectedN },
  })
  connect(device, spotChanged)
  local = mine() ?? checkSpot(saved, exists)
  addEventListener('pointerdown', touched, { capture: true, passive: true })
  addEventListener('keydown', touched, { capture: true })
  addEventListener('pagehide', leave)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') return leave()
    shown = Date.now()
    if (!idle() || snap.set.resume || Date.now() - lastSync > 30000) void sync()
  })
  if (!wait) openSpot()
  if (DEMO) return
  void sync()
  addEventListener('online', () => void sync())
  if (wait) setTimeout(openSpot, 2000)
}

// --- Gemerkte Stelle ---
let device = '',
  local: Spot | null = null, // beim Start gefunden, noch nicht geöffnet
  opened = false,
  shown = Date.now(),
  lastTouch = 0,
  changes = 0 // zählt mit, ob sich während des Sendens etwas geändert hat
/** Abgleich: Zeiger und Fingerabdruck der Antworten. rev, fid: was der Server von der Stelle kennt. */
const net = { cursor: 0, mark: '', rev: 0, fid: null as string | null, dirty: false, off: false }
const TAB = 'hanzi.spot'
const owner = () => (DEMO ? 'demo' : (account?.id ?? ''))
/** Nach dem Neuladen zählt die Stelle dieses Tabs, nicht die eines anderen. */
function mine(): Spot | null {
  try {
    const x = JSON.parse(sessionStorage.getItem(TAB) ?? 'null')
    return x?.owner === owner() ? checkSpot(x.spot, exists) : null
  } catch {
    return null
  }
}
/** Gibt es Text, Wort, Folge und Lektion auf diesem Gerät? */
function exists(v: View): boolean {
  if (v.v === 'word') return snap.d.byZ.has(v.z)
  if (v.v === 'text') return allTexts(snap.st.texts).some((t) => t.x === v.x)
  if (v.v === 'comic' || v.v === 'voices') return !!finde(v.c)
  if (v.v === 'chat') return !!chat(v.c)
  if (v.v === 'lesson') return LESSONS.some((l) => l.id === v.g)
  if (v.v === 'topic') return TOPICS.some((x) => x.id === v.t)
  return snap.st.placed !== null || !boxKey(v)
}
function openSpot(other?: Spot) {
  if (!other && opened) return
  opened = true
  const s = other ?? local,
    go = s && aged(s, Date.now())
  local = null
  install(go)
  put({
    opening: false,
    offer: null,
    jump: go ? { n: (snap.jump?.n ?? 0) + 1, view: go.view, prev: go.prev } : snap.jump,
  })
}
const keepNet = () => void db?.kv.put({ k: 'net', v: { ...net } }).catch(() => {})
function spotChanged() {
  changes++
  net.dirty = true
  const spot = current()
  try {
    sessionStorage.setItem(TAB, JSON.stringify({ owner: owner(), spot }))
  } catch {
    /* kein Platz oder gesperrt: dann ohne */
  }
  spotRow ??= Promise.resolve().then(() => {
    spotRow = null
    db?.kv
      .bulkPut([
        { k: 'spot', v: current() },
        { k: 'net', v: { ...net } },
      ])
      .catch(() => {})
  })
  if (!DEMO && snap.set.resume && !snap.offer) schedule(snap.set.saver ? 120000 : 2000)
}
let spotRow: Promise<void> | null = null
function touched() {
  const t = Date.now(),
    pause = t - Math.max(lastTouch, shown)
  lastTouch = t
  // Nach längerer Pause kann es auf einem anderen Gerät weitergegangen sein.
  if (!DEMO && snap.ready && pause > 60000) void sync()
}
/** „Dort weitermachen“ oder „Hier bleiben“ */
export function takeOffer(yes: boolean) {
  const s = snap.offer
  if (!s) return
  if (yes) {
    net.dirty = false
    keepNet()
    return openSpot(s)
  }
  put({ offer: null })
  net.dirty = true
  void sync()
}
/** Der Server kennt eine andere Stelle als die, auf der dieses Gerät aufbaut. */
function otherSpot(v: unknown) {
  const s = checkSpot(v, exists)
  if (!s || s.dev === device) return
  const untouched = snap.opening || lastTouch < shown,
    here = snap.opening && local ? local : current()
  if (untouched && !net.dirty) openSpot(s)
  else if (
    worth(s) &&
    !(same(s.view, here.view) && JSON.stringify(s.box?.vals) === JSON.stringify(here.box?.vals))
  )
    put({ offer: s })
}
function askSpot() {
  if (!snap.set.resume) return net.off ? undefined : { base: net.rev, v: null }
  if (!net.dirty || snap.offer || snap.opening) return { base: net.rev }
  return { base: net.rev, v: pack(current(), net.fid) }
}
function hearSpot(r: unknown, asked: ReturnType<typeof askSpot>, at: number) {
  const a = r as { rev: number; v?: unknown; need?: boolean } | undefined
  if (!a || !Number.isInteger(a.rev) || !asked) return
  net.rev = a.rev
  if ('v' in a) {
    net.fid = ((a.v as Spot | null)?.box as { fid?: string } | null)?.fid ?? null
    net.off = false
    if (a.v) otherSpot(a.v)
    // Kam dieselbe Stelle schon mit einer anderen Sendung an, ist nichts mehr offen.
    const v = a.v as Spot | null
    if (v?.dev === device && v.at === current().at) net.dirty = false
    // Eigene Änderungen gehen jetzt mit der richtigen Nummer noch einmal hinaus.
    if (net.dirty && !snap.offer) schedule(1000)
  } else if (a.need) net.fid = null
  else if (asked.v !== undefined) {
    net.off = asked.v === null
    const b = current().box
    net.fid = asked.v === null || !b ? null : fixId(b)
    if (changes === at) net.dirty = false
  }
}

let later: ReturnType<typeof setTimeout> | undefined,
  due = 0
/** Sammelt Änderungen, sendet aber spätestens nach 10 Sekunden, mit „Daten sparen“ nach 2 Minuten. */
function schedule(ms: number) {
  const t = Date.now()
  due ||= t + Math.max(ms, 10000)
  clearTimeout(later)
  later = setTimeout(() => void sync(), Math.min(ms, Math.max(0, due - t)))
}
const idle = () => !pending.size && !(net.dirty && snap.set.resume && !snap.offer)
/** Nimmt neue Ereignisse sofort in den Lernstand auf. saved meldet, wann sie gespeichert sind. */
export function record(list: NewEv[]): { evs: Ev[]; saved: Promise<void> } {
  const t = Date.now(),
    add = list.map((e, i) => ({ ...e, id: uuid(), t: t + i }) as Ev)
  const evs = [...snap.evs, ...add].sort(order)
  extend(snap.d, add)
  for (const e of add) pending.set(e.id, e)
  put({ evs, st: replay(evs, snap.d), sync: { ...snap.sync, open: pending.size } })
  return { evs: add, saved: keep(add) }
}
async function keep(add: Ev[]) {
  // Kurz warten, bis die Übung ihre neue Stelle gemeldet hat. Beides wird zusammen gespeichert,
  // sonst käme nach einem Absturz dieselbe Karte noch einmal.
  await Promise.resolve()
  try {
    const x = db
    await x?.transaction('rw', x.ev, x.kv, async () => {
      await x.ev.bulkPut(add.map((e) => ({ ...e, synced: 0 })))
      await x.kv.put({ k: 'spot', v: current() })
    })
  } catch {
    put({ volatile: true })
  }
  if (add.some(setsPicture)) await forgetPhotos()
  schedule(snap.set.saver ? 120000 : snap.set.resume ? 2000 : 5000)
}
/** Speichert neue Ereignisse und gibt sie mit ihrer ID zurück. */
export async function log(list: NewEv[]): Promise<Ev[]> {
  const r = record(list)
  await r.saved
  return r.evs
}
export async function saveSet(p: Partial<Settings>) {
  put({ set: { ...snap.set, ...p } })
  await log([{ k: 'set', v: p }])
}
/** Nur anzeigen, z. B. während die Farbe noch gezogen wird. */
export const previewSet = (p: Partial<Settings>) => put({ set: { ...snap.set, ...p } })

async function merge(list: Ev[], synced: 0 | 1) {
  const have = new Set(snap.evs.map((e) => e.id)),
    add = list.filter((e) => usable(e) && !have.has(e.id) && !!have.add(e.id))
  if (!add.length) return 0
  await db?.ev.bulkPut(add.map((e) => ({ ...e, synced })))
  if (!synced) for (const e of add) pending.set(e.id, e)
  const evs = [...snap.evs, ...add].sort(order)
  extend(snap.d, add)
  const st = replay(evs, snap.d)
  put({ evs, st, set: { ...snap.set, ...st.set } })
  if (add.some(setsPicture)) await forgetPhotos()
  return add.length
}
/** Nimmt ersetzte Profilfotos auch auf diesem Gerät aus dem Verlauf. Der Server macht dasselbe. */
async function forgetPhotos() {
  const old = new Set(oldPhotos(snap.evs).map((e) => e.id))
  if (!old.size) return
  put({ evs: snap.evs.map((e) => (old.has(e.id) ? withoutPhoto(e) : e)) })
  try {
    await db?.ev
      .where('id')
      .anyOf([...old])
      .modify((r) => {
        Object.assign(r, withoutPhoto(r))
      })
  } catch {
    put({ volatile: true })
  }
}

/** Weiterlernen bleibt möglich, die Antworten warten auf dem Gerät. */
const expired = () => put({ sync: { ...snap.sync, state: 'out' } })
function lock(authError: string) {
  remember(null)
  account = null
  put({ ready: false, authError })
}

let running = false,
  more = false,
  full = false, // am Ende einer Übung auch die Rangliste
  lastSync = 0
/** Eine Sendung. quick: beim Verlassen der App, ohne Warten und so, dass der Browser sie zu Ende bringt. */
async function exchange(quick = false): Promise<'more' | 'done' | 'stop'> {
  let size = 0
  const mine: Ev[] = []
  for (const e of pending.values()) {
    size += JSON.stringify(e).length
    if (mine.length && (mine.length >= 500 || size > (quick ? 30000 : 400000))) break
    mine.push(e)
  }
  const spot = askSpot(),
    at = changes,
    body = JSON.stringify({
      expectedUser: account!.id,
      since: net.cursor,
      mark: net.mark,
      events: mine,
      ...(spot ? { spot } : {}),
    })
  const r = await fetch('/api/sync', {
    method: 'POST',
    redirect: 'manual',
    headers: { 'content-type': 'application/json' },
    body,
    ...(quick && body.length < 30000 ? { keepalive: true } : {}), // höchstens 64 KB, Zeichen zählen bis zu drei Byte
  })
  if (r.status === 409) {
    location.reload()
    return 'stop'
  }
  if (r.status === 401 || r.type === 'opaqueredirect' || (r.status >= 300 && r.status < 400)) {
    expired()
    return 'stop'
  }
  if (r.status === 403) {
    lock('Dieses Konto ist nicht eingeladen.')
    return 'stop'
  }
  if (!r.ok) throw new Error(`Server antwortet mit ${r.status}`)
  const b = (await r.json()) as {
    events: Ev[]
    cursor: number
    more: boolean
    rejected?: string[]
    mark?: string
    spot?: unknown
  }
  await merge(b.events, 1)
  const no = new Set(b.rejected)
  if (no.size) console.warn('Vom Server abgelehnt:', [...no])
  await db?.ev.bulkUpdate(mine.map((e) => ({ key: e.id, changes: { synced: no.has(e.id) ? 2 : 1 } })))
  for (const e of mine) pending.delete(e.id)
  rejectedN += no.size
  // Zwei Sendungen können sich überholen. Der Zeiger geht dann nicht zurück.
  if (b.cursor >= net.cursor) {
    net.cursor = b.cursor
    net.mark = b.mark ?? ''
  }
  const need = !!(b.spot as { need?: boolean } | undefined)?.need
  hearSpot(b.spot, spot, at)
  keepNet()
  return pending.size || b.more || need ? 'more' : 'done'
}
/** now: am Ende einer Übung oder auf Wunsch. Dann geht auch der Platz in der Rangliste mit. */
export async function sync(now = false) {
  if (now) full = true
  if (running) {
    more = true
    return
  }
  if (DEMO || !snap.ready || !account) return
  running = true
  clearTimeout(later)
  due = 0
  try {
    const session = await readSession()
    if (session.state === 'signed-out') return expired()
    if (session.state !== 'signed-in') return lock('Dieses Konto ist nicht eingeladen.')
    if (session.account.id !== account.id) {
      remember(session.account)
      location.reload()
      return
    }
    const user = session.account.name
    put({ sync: { ...snap.sync, state: 'busy', user } })
    for (;;) {
      more = false
      const r = await exchange()
      if (r === 'stop') return
      if (r === 'done' && !more) break
    }
    const at = (lastSync = Date.now())
    await db?.kv.put({ k: 'format', v: FORMAT })
    await db?.kv.put({ k: 'syncedAt', v: at })
    put({ sync: { state: 'ok', user, at, open: pending.size, rejected: rejectedN } })
    // Eigener Platz bleibt aktuell, auch wenn man die Rangliste nicht öffnet. Fehler stören hier nicht.
    if (full || !snap.set.rank || at - ranked > RANK_EVERY) void rank(false).catch(() => {})
    full = false
  } catch (e) {
    put({
      sync: {
        ...snap.sync,
        state: 'error',
        msg:
          e instanceof NetworkError || e instanceof TypeError
            ? 'Kein Netz. Wird später gesichert.'
            : e instanceof Error
              ? e.message
              : 'Abgleich fehlgeschlagen',
      },
    })
  } finally {
    running = false
    if (snap.opening) openSpot()
  }
}
let leaving = ''
/** App wird verlassen: Was offen ist, sofort senden. Kommt es nicht an, bleibt es für später gespeichert. */
function leave() {
  if (DEMO || !snap.ready || !account || idle() || navigator.onLine === false) return
  clearTimeout(later)
  due = 0
  // Browser melden das Verlassen oft zweimal (ausgeblendet und geschlossen). Einmal senden genügt.
  const what = `${changes}|${[...pending.keys()].join()}`
  if (what === leaving) return
  leaving = what
  exchange(true)
    .catch(() => {})
    .finally(() => what === leaving && (leaving = ''))
}

const RANK_EVERY = 5 * 60000
let ranked = 0
let shared = ''
/** Teilt den eigenen Stand und holt die Rangliste. Wer nicht mehr mitmacht, wird gelöscht. */
export async function rank(list = true): Promise<RankRow[]> {
  const { rank: name, ava } = snap.set,
    me = name ? { name, ava, ...score(snap.st, snap.d, Date.now()) } : null
  if (DEMO) return me ? [{ ...me, me: true }, ...sampleRanks()] : []
  if (!account) return []
  if (!me && !(await db?.kv.get('ranked'))?.v) return []
  const now = JSON.stringify(me)
  if (!list && now === shared) return []
  // Vor dem Senden merken: Kommt nur die Antwort nicht an, wird später trotzdem gelöscht.
  if (me) await db?.kv.put({ k: 'ranked', v: true })
  // Fotos gehen nur über die Leitung, wenn die andere Seite sie noch nicht hat.
  const pics = ((await db?.kv.get('pics'))?.v ?? {}) as Record<string, string>,
    sent = (await db?.kv.get('pic'))?.v as string | undefined,
    pic = me && isPhoto(me.ava) ? await picId(me.ava) : undefined
  const ask = async (slim: boolean) => {
    const { ava, ...rest } = me ?? { ava: '' },
      r = await fetch('/api/rank', {
        method: 'POST',
        redirect: 'manual',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          expectedUser: account!.id,
          me: me && (slim ? { ...rest, pic } : { ...rest, ava }),
          list,
          pics: Object.keys(pics),
        }),
      }).catch(() => {
        throw new Error('Kein Netz. Die Rangliste braucht eine Verbindung.')
      })
    if (r.status === 401 || r.type === 'opaqueredirect')
      throw new Error('Deine Anmeldung ist abgelaufen. Bitte melde dich neu an.')
    if (!r.ok) throw new Error('Die Rangliste ist gerade nicht erreichbar.')
    return (await r.json()) as { list: (RankRow & { pic?: string })[]; need?: boolean }
  }
  let body = await ask(!!pic && pic === sent)
  if (body.need) body = await ask(false)
  shared = now
  ranked = Date.now()
  await db?.kv.put({ k: 'pic', v: pic ?? '' })
  if (!me) {
    await db?.kv.put({ k: 'ranked', v: false })
    await db?.kv.delete('pics')
  }
  const out = body.list.map(({ pic, ...x }) => ({ ...x, ava: x.ava || (pic && pics[pic]) || '' }))
  // Nur Fotos von Personen behalten, die noch in der Liste stehen
  if (list && me)
    await db?.kv.put({
      k: 'pics',
      v: Object.fromEntries(body.list.flatMap((x, i) => (x.pic && out[i].ava ? [[x.pic, out[i].ava]] : []))),
    })
  return out
}
const sampleRanks = (): RankRow[] => {
  const week = monday(dayOf(Date.now()))
  return [
    { name: 'Lena', ava: '🦊', week, n: 214, chars: 811, hsk: 3.4, days: 5 },
    { name: 'Jonas', ava: '🐼', week, n: 96, chars: 402, hsk: 2.1, days: 3 },
    { name: 'Mei', ava: '', week, n: 41, chars: 655, hsk: 2.9, days: 2 },
  ]
}

/** Direkt zur Anmeldung. Die Seite /login würde das gemerkte Konto auf diesem Gerät vergessen. */
export const login = () => loginUrl(account)
export function logout() {
  remember(null)
  location.assign('/logout')
}

type Claude = {
  use(
    n: 'downloads',
  ): Promise<null | { save(o: { filename: string; data: Blob | string }): Promise<unknown> }>
  use(n: 'sample'): Promise<null | Sample>
}
export type Sample = { (q: string, o?: object): Promise<{ text: string }> }
export const host = () => (window as unknown as { claude?: Claude }).claude
export async function download(name: string, type: string, text: string) {
  const h = DEMO ? host() : undefined
  if (h) {
    const d = await h.use('downloads')
    if (!d) throw new Error('Speichern ist hier nicht möglich.')
    await d.save({ filename: name, data: new Blob([text], { type }) })
    return
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
const stamp = () => new Date().toISOString().slice(0, 10)
export const exportJson = () =>
  download(
    `hanzi-${stamp()}.json`,
    'application/json',
    JSON.stringify({ app: 'hanzi', version: 1, events: snap.evs }),
  )
/** Liest direkt aus der Datenbank, auch wenn die App nicht starten kann. */
export async function exportRaw() {
  if (!db) throw new Error('Auf diesem Gerät ist kein Lernstand lesbar.')
  const events = (await db.ev.toArray()).map(plainRow)
  await download(
    `hanzi-rettung-${stamp()}.json`,
    'application/json',
    JSON.stringify({ app: 'hanzi', version: 1, events }),
  )
}
export async function exportLegacy() {
  if (!(await Dexie.exists('hanzi'))) throw new Error('Kein alter Lernstand auf diesem Gerät gefunden.')
  const legacy = new Db('hanzi')
  try {
    const rows = await legacy.ev.toArray()
    if (!rows.length) throw new Error('Der alte Lernstand enthält keine Einträge.')
    await download(
      `hanzi-alt-${stamp()}.json`,
      'application/json',
      JSON.stringify({ app: 'hanzi', version: 1, events: rows.map(plainRow) }),
    )
  } finally {
    legacy.close()
  }
}
export async function exportCsv() {
  const q = (s: unknown) => `"${String(s ?? '').replace(/"/g, '""')}"`
  const undone = new Set(snap.evs.flatMap((e) => (e.k === 'undo' ? [e.x] : [])))
  const rows = snap.evs
    .filter((e) => !undone.has(e.id))
    .filter((e) => e.k === 'rev' || e.k === 'typ' || e.k === 'say')
    .map((e) =>
      e.k === 'rev'
        ? [new Date(e.t).toISOString(), 'erkennen', e.z, e.g, e.e ?? '', '', e.ms]
        : e.k === 'say'
          ? [new Date(e.t).toISOString(), 'sagen', e.z, e.g, '', '', e.ms]
          : [new Date(e.t).toISOString(), 'tippen', e.s, '', '', e.a, e.ms],
    )
  await download(
    `hanzi-${stamp()}.csv`,
    'text/csv',
    '\ufeff' +
      [['zeit', 'art', 'text', 'note', 'fehlerart', 'antwort', 'ms'], ...rows]
        .map((r) => r.map(q).join(','))
        .join('\n'),
  )
}
export async function importJson(file: File) {
  const j = JSON.parse(await file.text())
  if (!Array.isArray(j?.events)) throw new Error('Das ist keine Sicherung dieser App.')
  // Nur was der Server annimmt, sonst bliebe der Import auf diesem Gerät hängen.
  const good = j.events.filter(valid) as Ev[]
  return { added: await merge(good, 0), skipped: j.events.length - good.length }
}
let lexP: Promise<Lex> | null = null
/** Großes Nachschlagewerk, wird erst beim Lesen geladen. */
export const loadLex = () =>
  (lexP ??= fetch(`${import.meta.env.BASE_URL}lex.csv`)
    .then((r) => {
      if (!r.ok) throw new Error('Wörterbuch fehlt')
      return r.text()
    })
    .then(parseLex)
    .catch((e) => {
      lexP = null
      throw e
    }))
export async function reset() {
  await db?.ev.clear()
  await db?.kv.clear()
  await db?.voice.clear()
  pending.clear()
  const d = snap.d
  put({ evs: [], st: replay([], d), set: defaults })
  install(null)
}
/** Tabelle der eingesprochenen Sprechblasen. Ohne Speicher gibt es keine. */
export const voices = () => db?.voice ?? null
export async function loadSample() {
  const { sample } = await import('./demo')
  await reset()
  await merge(sample(snap.d), 0)
}
