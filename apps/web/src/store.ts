import Dexie, { type Table } from 'dexie'
import { useSyncExternalStore } from 'react'
import { NetworkError, readSession, validAccount, type Account } from './account'
import { parseLex, type Lex } from './text'
import { defaults, extend, makeDict, replay, type Dict, type Ev, type Settings, type St } from './core'

type Row = Ev & { synced: 0 | 1 }
class Db extends Dexie {
  ev!: Table<Row, string>; kv!: Table<{ k: string; v: unknown }, string>
  constructor(name: string) { super(name); this.version(1).stores({ ev: 'id, t, synced', kv: 'k' }) }
}
type Omitted<T> = T extends unknown ? Omit<T, 'id' | 't'> : never
export type NewEv = Omitted<Ev>
export type Sync = { state: 'off' | 'out' | 'ok' | 'busy' | 'error'; user?: string; at?: number; open: number; msg?: string }
type Snap = { ready: boolean; authError?: string; offlineAuthUnavailable?: boolean; d: Dict; evs: Ev[]; st: St; set: Settings; sync: Sync; volatile: boolean; rev: number }

export const DEMO = import.meta.env.MODE === 'demo'
let db: Db | null = null, snap = { ready: false, rev: 0 } as Snap
let account: Account | null = null, offlineAuthUnavailable = false
const ACCOUNT_KEY = 'hanzi.account'
function remembered(): Account | null {
  try { const raw = localStorage.getItem(ACCOUNT_KEY), value = raw && JSON.parse(raw); return validAccount(value) ? value : null }
  catch (e) { offlineAuthUnavailable = true; console.warn('Offline-Anmeldung nicht verfügbar:', e); return null }
}
function remember(value: Account | null) {
  try { if (value) localStorage.setItem(ACCOUNT_KEY, JSON.stringify(value)); else localStorage.removeItem(ACCOUNT_KEY) }
  catch (e) { offlineAuthUnavailable = true; console.warn('Offline-Anmeldung nicht verfügbar:', e) }
}
const subs = new Set<() => void>()
const put = (p: Partial<Snap>) => { snap = { ...snap, ...p, rev: snap.rev + 1 }; subs.forEach((f) => f()) }
export const useApp = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => snap)
const uuid = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
const order = (a: Ev, b: Ev) => a.t - b.t || (a.id < b.id ? -1 : 1)

export async function boot() {
  if (!DEMO) {
    try {
      const session = await readSession()
      if (session.state !== 'signed-in') {
        remember(null)
        return put({ authError: session.state === 'uninvited' ? 'Dieses Microsoft-Konto ist nicht eingeladen.' : 'Bitte melde dich mit einem eingeladenen Microsoft-Konto an.' })
      }
      account = session.account
      remember(account)
    } catch (e) {
      if (e instanceof NetworkError) account = remembered()
      if (!account) return put({ authError: e instanceof NetworkError ? 'Keine Verbindung. Die erste Anmeldung braucht Internet.' : 'Der Anmeldestatus konnte nicht geprüft werden.' })
    }
    addEventListener('storage', (e) => { if (e.key === ACCOUNT_KEY) location.reload() })
  }
  const raw = (await import('./data/dict.json')).default as unknown as Parameters<typeof makeDict>[0]
  const d = makeDict(raw)
  let evs: Ev[] = [], set = defaults, at: number | undefined, volatile = false, open = 0
  try {
    const x = new Db(DEMO ? 'hanzi-demo' : `hanzi-user-${account!.id}`)
    // Manche Browser lassen das Öffnen ohne Fehler hängen. Dann ohne Speicher starten.
    const rows = await Promise.race([x.open().then(() => x.ev.toArray()), new Promise<never>((_, no) => setTimeout(() => no(new Error('Zeitlimit')), DEMO ? 2500 : 10000))])
    db = x; open = rows.filter((r) => !r.synced).length
    evs = rows.map(({ synced: _s, ...e }) => e as Ev).sort(order); extend(d, evs)
    set = { ...defaults, ...((await db.kv.get('settings'))?.v as Settings | undefined) }
    at = (await db.kv.get('syncedAt'))?.v as number | undefined
    navigator.storage?.persist?.().catch(() => {})
  } catch { db = null; volatile = true }
  const st = replay(evs, d); set = { ...set, ...st.set }
  put({ ready: true, authError: undefined, offlineAuthUnavailable, d, evs, st, set, volatile, sync: { state: DEMO ? 'off' : 'busy', user: account?.name, at, open } })
  if (!DEMO) { void sync(); addEventListener('online', () => void sync()); document.addEventListener('visibilitychange', () => { void sync() }) }
}

let later: ReturnType<typeof setTimeout> | undefined
export async function log(list: NewEv[]) {
  const t = Date.now(), add = list.map((e, i) => ({ ...e, id: uuid(), t: t + i }) as Ev)
  const evs = [...snap.evs, ...add].sort(order); extend(snap.d, add)
  put({ evs, st: replay(evs, snap.d), sync: { ...snap.sync, open: snap.sync.open + add.length } })
  try { await db?.ev.bulkPut(add.map((e) => ({ ...e, synced: 0 }))) } catch { put({ volatile: true }) }
  clearTimeout(later); later = setTimeout(() => void sync(), 5000)
}
export async function saveSet(p: Partial<Settings>) { put({ set: { ...snap.set, ...p } }); await log([{ k: 'set', v: p }]) }
/** Nur anzeigen, z. B. während die Farbe noch gezogen wird. */
export const previewSet = (p: Partial<Settings>) => put({ set: { ...snap.set, ...p } })

const KINDS = new Set(['place', 'done', 'rev', 'typ', 'add', 'know', 'text', 'read', 'del', 'split', 'gram', 'set'])
const valid = (e: unknown): e is Ev => { const x = e as Ev; return !!x && typeof x.id === 'string' && Number.isFinite(x.t) && KINDS.has(x.k) }
async function merge(list: Ev[], synced: 0 | 1) {
  const have = new Set(snap.evs.map((e) => e.id)), add = list.filter((e) => valid(e) && !have.has(e.id))
  if (!add.length) return 0
  await db?.ev.bulkPut(add.map((e) => ({ ...e, synced })))
  const evs = [...snap.evs, ...add].sort(order); extend(snap.d, add); const st = replay(evs, snap.d); put({ evs, st, set: { ...snap.set, ...st.set } })
  return add.length
}

let running = false
export async function sync() {
  if (running || DEMO || !snap.ready || !account) return
  running = true
  try {
    const session = await readSession()
    if (session.state !== 'signed-in') {
      remember(null); account = null
      return put({ ready: false, authError: session.state === 'uninvited' ? 'Dieses Microsoft-Konto ist nicht eingeladen.' : 'Bitte melde dich erneut an.' })
    }
    if (session.account.id !== account.id) { remember(session.account); location.reload(); return }
    const user = session.account.name
    put({ sync: { ...snap.sync, state: 'busy', user } })
    let since = ((await db?.kv.get('cursor'))?.v as number | undefined) ?? 0
    for (;;) {
      const pend = db ? await db.ev.where('synced').equals(0).limit(500).toArray() : []; let size = 0
      const cut = pend.findIndex((e) => (size += JSON.stringify(e).length) > 400_000), mine = cut > 0 ? pend.slice(0, cut) : pend
      const r = await fetch('/api/sync', { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedUser: account.id, since, events: mine.map(({ synced: _s, ...e }) => e) }) })
      if (r.status === 409 || r.type === 'opaqueredirect' || (r.status >= 300 && r.status < 400)) { location.reload(); return }
      if (r.status === 401 || r.status === 403) {
        remember(null); account = null
        return put({ ready: false, authError: 'Die Anmeldung ist abgelaufen oder dieses Konto ist nicht eingeladen.' })
      }
      if (!r.ok) throw new Error(`Server antwortet mit ${r.status}`)
      const body = (await r.json()) as { events: Ev[]; cursor: number; more: boolean }
      await merge(body.events, 1)
      await db?.ev.bulkUpdate(mine.map((e) => ({ key: e.id, changes: { synced: 1 } })))
      since = body.cursor; await db?.kv.put({ k: 'cursor', v: since })
      if (mine.length === pend.length && pend.length < 500 && !body.more) break
    }
    const at = Date.now(); await db?.kv.put({ k: 'syncedAt', v: at })
    put({ sync: { state: 'ok', user, at, open: (await db?.ev.where('synced').equals(0).count()) ?? 0 } })
  } catch (e) { put({ sync: { ...snap.sync, state: 'error', msg: e instanceof NetworkError ? 'Kein Netz. Wird später gesichert.' : e instanceof Error ? e.message : 'Abgleich fehlgeschlagen' } }) } finally { running = false }
}

export function logout() { remember(null); location.assign('/logout') }

type Claude = { use(n: 'downloads'): Promise<null | { save(o: { filename: string; data: Blob | string }): Promise<unknown> }>; use(n: 'sample'): Promise<null | Sample> }
export type Sample = { (q: string, o?: object): Promise<{ text: string }> }
export const host = () => (window as unknown as { claude?: Claude }).claude
async function download(name: string, type: string, text: string) {
  const h = DEMO ? host() : undefined
  if (h) { const d = await h.use('downloads'); if (!d) throw new Error('Speichern ist hier nicht möglich.'); await d.save({ filename: name, data: new Blob([text], { type }) }); return }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
const stamp = () => new Date().toISOString().slice(0, 10)
export const exportJson = () => download(`hanzi-${stamp()}.json`, 'application/json', JSON.stringify({ app: 'hanzi', version: 1, events: snap.evs }))
export async function exportLegacy() {
  if (!(await Dexie.exists('hanzi'))) throw new Error('Kein alter Lernstand auf diesem Gerät gefunden.')
  const legacy = new Db('hanzi')
  try {
    const rows = await legacy.ev.toArray()
    if (!rows.length) throw new Error('Der alte Lernstand enthält keine Einträge.')
    await download(`hanzi-alt-${stamp()}.json`, 'application/json', JSON.stringify({ app: 'hanzi', version: 1, events: rows.map(({ synced: _s, ...e }) => e) }))
  } finally { legacy.close() }
}
export async function exportCsv() {
  const q = (s: unknown) => `"${String(s ?? '').replace(/"/g, '""')}"`
  const rows = snap.evs.filter((e) => e.k === 'rev' || e.k === 'typ').map((e) => e.k === 'rev'
    ? [new Date(e.t).toISOString(), 'erkennen', e.z, e.g, e.e ?? '', '', e.ms] : [new Date(e.t).toISOString(), 'tippen', e.s, '', '', e.a, e.ms])
  await download(`hanzi-${stamp()}.csv`, 'text/csv', '\ufeff' + [['zeit', 'art', 'text', 'note', 'fehlerart', 'antwort', 'ms'], ...rows].map((r) => r.map(q).join(',')).join('\n'))
}
export async function importJson(file: File) {
  const j = JSON.parse(await file.text()); if (!Array.isArray(j?.events)) throw new Error('Das ist keine Sicherung dieser App.')
  return merge(j.events, 0)
}
export function say(text: string, rate = 0.9) {
  try {
    const u = new SpeechSynthesisUtterance(text); u.lang = 'zh-CN'; u.rate = rate
    const v = speechSynthesis.getVoices().find((x) => /^zh[-_]CN/i.test(x.lang)); if (v) u.voice = v
    speechSynthesis.cancel(); speechSynthesis.speak(u)
  } catch { /* Gerät ohne Sprachausgabe */ }
}

let lexP: Promise<Lex> | null = null
/** Großes Nachschlagewerk, wird erst beim Lesen geladen. */
export const loadLex = () => (lexP ??= fetch(`${import.meta.env.BASE_URL}lex.csv`).then((r) => { if (!r.ok) throw new Error('Wörterbuch fehlt'); return r.text() }).then(parseLex).catch((e) => { lexP = null; throw e }))
export async function reset() { await db?.ev.clear(); await db?.kv.clear(); const d = snap.d; put({ evs: [], st: replay([], d), set: defaults }) }
export async function loadSample() { const { sample } = await import('./demo'); await reset(); await merge(sample(snap.d), 0) }
