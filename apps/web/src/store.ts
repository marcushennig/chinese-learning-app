import Dexie, { type Table } from 'dexie'
import { useSyncExternalStore } from 'react'
import { NetworkError, readSession, validAccount, type Account } from './account'
import { oldPhotos, setsPicture, usable, valid, withoutPhoto } from '../../api/src/events.js'
import { monday, score, type RankRow } from './rank'
import { extraSentences } from './sentences'
import { parseLex, type Lex } from './text'
import { dayOf, defaults, extend, makeDict, replay, type Dict, type Ev, type Settings, type St } from './core'

type Row = Ev & { synced: 0 | 1 | 2 } // 0: offen, 1: gesichert, 2: vom Server abgelehnt
class Db extends Dexie {
  ev!: Table<Row, string>
  kv!: Table<{ k: string; v: unknown }, string>
  constructor(name: string) {
    super(name)
    this.version(1).stores({ ev: 'id, t, synced', kv: 'k' })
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
}

export const DEMO = import.meta.env.MODE === 'demo'
let db: Db | null = null,
  snap = { ready: false, rev: 0 } as Snap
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
              ? 'Dieses Microsoft-Konto ist nicht eingeladen.'
              : 'Bitte melde dich mit einem eingeladenen Microsoft-Konto an.',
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
  const raw = (await import('./data/dict.json')).default as unknown as Parameters<typeof makeDict>[0]
  const d = makeDict(raw)
  d.sents.push(...extraSentences(d))
  let evs: Ev[] = [],
    set = defaults,
    at: number | undefined,
    volatile = false,
    open = 0,
    rejected = 0
  try {
    const x = new Db(DEMO ? 'hanzi-demo' : `hanzi-user-${account!.id}`)
    // Manche Browser lassen das Öffnen ohne Fehler hängen. Dann ohne Speicher starten.
    const rows = await Promise.race([
      x.open().then(() => x.ev.toArray()),
      new Promise<never>((_, no) => setTimeout(() => no(new Error('Zeitlimit')), DEMO ? 2500 : 10000)),
    ])
    db = x
    open = rows.filter((r) => r.synced === 0).length
    rejected = rows.filter((r) => r.synced === 2).length
    evs = rows.map(plainRow).filter(usable).sort(order)
    extend(d, evs)
    set = { ...defaults, ...((await db.kv.get('settings'))?.v as Settings | undefined) }
    at = (await db.kv.get('syncedAt'))?.v as number | undefined
    navigator.storage?.persist?.().catch(() => {})
  } catch {
    db = null
    volatile = true
  }
  const st = replay(evs, d)
  set = { ...set, ...st.set }
  put({
    ready: true,
    authError: undefined,
    offlineAuthUnavailable,
    d,
    evs,
    st,
    set,
    volatile,
    sync: { state: DEMO ? 'off' : 'busy', user: account?.name, at, open, rejected },
  })
  if (!DEMO) {
    void sync()
    addEventListener('online', () => void sync())
    document.addEventListener('visibilitychange', () => {
      void sync()
    })
  }
}

let later: ReturnType<typeof setTimeout> | undefined
/** Speichert neue Ereignisse und gibt sie mit ihrer ID zurück. */
export async function log(list: NewEv[]): Promise<Ev[]> {
  const t = Date.now(),
    add = list.map((e, i) => ({ ...e, id: uuid(), t: t + i }) as Ev)
  const evs = [...snap.evs, ...add].sort(order)
  extend(snap.d, add)
  put({ evs, st: replay(evs, snap.d), sync: { ...snap.sync, open: snap.sync.open + add.length } })
  try {
    await db?.ev.bulkPut(add.map((e) => ({ ...e, synced: 0 })))
  } catch {
    put({ volatile: true })
  }
  if (add.some(setsPicture)) await forgetPhotos()
  clearTimeout(later)
  later = setTimeout(() => void sync(), 5000)
  return add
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

let running = false
export async function sync() {
  if (running || DEMO || !snap.ready || !account) return
  running = true
  try {
    const session = await readSession()
    if (session.state === 'signed-out') return expired()
    if (session.state !== 'signed-in') return lock('Dieses Microsoft-Konto ist nicht eingeladen.')
    if (session.account.id !== account.id) {
      remember(session.account)
      location.reload()
      return
    }
    const user = session.account.name
    put({ sync: { ...snap.sync, state: 'busy', user } })
    const current = (await db?.kv.get('format'))?.v === FORMAT
    let since = current ? (((await db?.kv.get('cursor'))?.v as number | undefined) ?? 0) : 0
    for (;;) {
      const pend = db ? await db.ev.where('synced').equals(0).limit(500).toArray() : []
      let size = 0
      const cut = pend.findIndex((e) => (size += JSON.stringify(e).length) > 400_000),
        mine = cut > 0 ? pend.slice(0, cut) : pend
      const r = await fetch('/api/sync', {
        method: 'POST',
        redirect: 'manual',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          expectedUser: account.id,
          since,
          events: mine.map(plainRow),
        }),
      })
      if (r.status === 409) {
        location.reload()
        return
      }
      if (r.status === 401 || r.type === 'opaqueredirect' || (r.status >= 300 && r.status < 400))
        return expired()
      if (r.status === 403) return lock('Dieses Microsoft-Konto ist nicht eingeladen.')
      if (!r.ok) throw new Error(`Server antwortet mit ${r.status}`)
      const body = (await r.json()) as {
        events: Ev[]
        cursor: number
        more: boolean
        rejected?: string[]
      }
      await merge(body.events, 1)
      const no = new Set(body.rejected)
      if (no.size) console.warn('Vom Server abgelehnt:', [...no])
      await db?.ev.bulkUpdate(mine.map((e) => ({ key: e.id, changes: { synced: no.has(e.id) ? 2 : 1 } })))
      since = body.cursor
      await db?.kv.put({ k: 'cursor', v: since })
      if (mine.length === pend.length && pend.length < 500 && !body.more) break
    }
    const at = Date.now(),
      count = async (n: number) => (await db?.ev.where('synced').equals(n).count()) ?? 0
    await db?.kv.put({ k: 'format', v: FORMAT })
    await db?.kv.put({ k: 'syncedAt', v: at })
    put({ sync: { state: 'ok', user, at, open: await count(0), rejected: await count(2) } })
    // Eigener Platz bleibt aktuell, auch wenn man die Rangliste nicht öffnet. Fehler stören hier nicht.
    void rank(false).catch(() => {})
  } catch (e) {
    put({
      sync: {
        ...snap.sync,
        state: 'error',
        msg:
          e instanceof NetworkError
            ? 'Kein Netz. Wird später gesichert.'
            : e instanceof Error
              ? e.message
              : 'Abgleich fehlgeschlagen',
      },
    })
  } finally {
    running = false
  }
}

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
  const r = await fetch('/api/rank', {
    method: 'POST',
    redirect: 'manual',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ expectedUser: account.id, me, list }),
  }).catch(() => {
    throw new Error('Kein Netz. Die Rangliste braucht eine Verbindung.')
  })
  if (r.status === 401 || r.type === 'opaqueredirect')
    throw new Error('Deine Anmeldung ist abgelaufen. Bitte melde dich neu an.')
  if (!r.ok) throw new Error('Die Rangliste ist gerade nicht erreichbar.')
  const body = (await r.json()) as { list: RankRow[] }
  shared = now
  if (!me) await db?.kv.put({ k: 'ranked', v: false })
  return body.list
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
export const LOGIN = '/.auth/login/aad?post_login_redirect_uri=/'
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
  const d = snap.d
  put({ evs: [], st: replay([], d), set: defaults })
}
export async function loadSample() {
  const { sample } = await import('./demo')
  await reset()
  await merge(sample(snap.d), 0)
}
