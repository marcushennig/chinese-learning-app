// Weitermachen auf demselben und einem anderen Gerät, mit dem echten Server-Code
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { handle } from '../../../api/src/handler.js'
import { memory } from '../../../api/src/memory.js'

let anfragen = 0
let store: ReturnType<typeof memory>, user: string, offline: boolean, gate: Promise<void> | null
type Dev = { db: IDBFactory; local: Map<string, string>; tab: Map<string, string> }
const device = (): Dev => ({ db: new IDBFactory(), local: new Map(), tab: new Map() })
const storage = (m: Map<string, string>) => ({
  getItem: (k: string) => m.get(k) ?? null,
  setItem: (k: string, v: string) => m.set(k, v),
  removeItem: (k: string) => m.delete(k),
})
const header = () => Buffer.from(JSON.stringify({ userId: user, userRoles: ['learner'] })).toString('base64')
beforeEach(() => {
  store = memory()
  user = 'u1'
  offline = false
  gate = null
  vi.stubGlobal('fetch', async (url: string, o?: { body: string }) => {
    if (offline) throw new TypeError('offline')
    if (url === '/.auth/me')
      return Response.json({
        clientPrincipal: { userId: user, userDetails: `${user}@example.com`, userRoles: ['learner'] },
      })
    if (url !== '/api/sync') return Response.json({ list: [] })
    anfragen++
    const r = await handle({ header: header(), body: JSON.parse(o!.body), store })
    await gate
    return Response.json(r.jsonBody, { status: r.status })
  })
})
afterEach(() => vi.unstubAllGlobals())

/** Öffnet die App auf einem Gerät. Jeder Aufruf ist ein frischer Start. */
async function open(d: Dev, neuerTab = true) {
  if (neuerTab) d.tab.clear()
  vi.resetModules()
  vi.stubGlobal('indexedDB', d.db)
  vi.stubGlobal('localStorage', storage(d.local))
  vi.stubGlobal('sessionStorage', storage(d.tab))
  vi.stubGlobal('location', { reload: vi.fn(), assign: vi.fn() })
  const on: Record<string, () => void> = {}
  vi.stubGlobal('addEventListener', (k: string, f: () => void) => (on[k] = f))
  const doc = { addEventListener: (k: string, f: () => void) => (on[k] = f), visibilityState: 'visible' }
  vi.stubGlobal('document', doc)
  const { default: Dexie } = await import('dexie')
  Dexie.dependencies.indexedDB = d.db
  Dexie.dependencies.IDBKeyRange = IDBKeyRange
  const s = await import('./store'),
    k = await import('./spot')
  await s.boot()
  await vi.waitFor(() => expect(s.peek().opening || s.peek().sync?.state === 'busy').toBeFalsy())
  return { s, k, on, doc }
}
const learn = async ({ s, k }: Awaited<ReturnType<typeof open>>) => {
  await s.log([{ k: 'done' }])
  k.enter({ v: 'learn' })
}
const rev = { k: 'rev', z: '我', g: 3, ms: 1 } as const

test('neu starten und Gerät wechseln führt an dieselbe Stelle', async () => {
  const laptop = device(),
    handy = device()
  const a = await open(laptop)
  await learn(a)
  await a.s.log([rev])
  await a.s.sync()
  const same = await open(laptop)
  expect(same.s.peek().jump).toMatchObject({ view: { v: 'learn' } })
  const b = await open(handy)
  expect(b.s.peek().jump).toMatchObject({ view: { v: 'learn' } })
  expect(b.k.current().box!.id).toBe(a.k.current().box!.id)
  expect(b.s.peek().st.rec.has('我')).toBe(true)
  expect((await store.list(user, 0, 99)).filter((r) => r.e.k === 'rev')).toHaveLength(1)
})
test('eine Änderung während des Sendens geht danach auch hinaus', async () => {
  const a = await open(device())
  await learn(a)
  let free = () => {}
  gate = new Promise<void>((ok) => (free = ok))
  const first = a.s.sync()
  await new Promise((ok) => setTimeout(ok, 20))
  a.k.enter({ v: 'dict' })
  void a.s.sync()
  free()
  await first
  expect((await store.getSpot(user))!.v.view).toEqual({ v: 'dict' })
})
test('wer hier schon arbeitet, wird gefragt und nicht umgeleitet', async () => {
  const a = await open(device())
  await learn(a)
  await a.s.sync()
  const b = await open(device())
  b.on.pointerdown()
  b.k.enter({ v: 'dict' })
  // Inzwischen geht es auf dem ersten Gerät weiter. Es kennt die richtige Nummer.
  const row = (await store.getSpot(user))!
  await store.putSpot(user, { rev: row.rev + 1, v: { ...row.v, at: Date.now() } }, row.tag)
  await b.s.sync()
  expect(b.s.peek().offer).toMatchObject({ view: { v: 'learn' } })
  expect(b.k.current().view).toEqual({ v: 'dict' })
  b.s.takeOffer(false)
  await vi.waitFor(async () => expect((await store.getSpot(user))!.v.view).toEqual({ v: 'dict' }))
})
test('ohne Netz gilt der Stand dieses Geräts, Antworten kommen später genau einmal an', async () => {
  const d = device(),
    a = await open(d)
  await learn(a)
  await a.s.sync()
  offline = true
  await a.s.log([rev])
  const b = await open(d)
  expect(b.s.peek().jump).toMatchObject({ view: { v: 'learn' } })
  offline = false
  await b.s.sync()
  await b.s.sync()
  expect((await store.list(user, 0, 99)).filter((r) => r.e.k === 'rev')).toHaveLength(1)
})
test('beim Verlassen wird sofort gesendet', async () => {
  const a = await open(device())
  await learn(a)
  await a.s.log([rev])
  a.doc.visibilityState = 'hidden'
  const vorher = anfragen
  a.on.visibilitychange()
  a.on.pagehide()
  expect(anfragen - vorher).toBe(1)
  await vi.waitFor(async () => expect((await store.getSpot(user))?.v.view).toEqual({ v: 'learn' }))
  expect((await store.list(user, 0, 99)).some((r) => r.e.k === 'rev')).toBe(true)
})
test('ein anderes Konto auf demselben Gerät sieht die Stelle nicht', async () => {
  const d = device()
  await learn(await open(d))
  user = 'u2'
  const b = await open(d, false)
  expect(b.s.peek().jump).toBeNull()
  expect(b.k.current().view).toEqual({ v: 'home' })
})
test('ausgeschaltet: der Server vergisst die Stelle', async () => {
  const d = device(),
    a = await open(d)
  await learn(a)
  await a.s.sync()
  await a.s.saveSet({ resume: false })
  await a.s.sync()
  expect((await store.getSpot(user))!.v).toBeNull()
  const b = await open(d)
  expect(b.s.peek().jump).toMatchObject({ view: { v: 'learn' } })
})

test('Familienstimmen: eigene Tabelle, nie im Abgleich, getrennt nach Konto, alte Daten bleiben', async () => {
  const d = device()
  // Datenbank einer früheren Fassung mit einer Antwort
  const { default: Dexie } = await import('dexie'),
    alt = new Dexie('hanzi-user-u1', { indexedDB: d.db, IDBKeyRange })
  alt.version(1).stores({ ev: 'id, t, synced', kv: 'k' })
  await alt.table('ev').put({ id: 'alt', t: 5, ...rev, synced: 0 })
  alt.close()
  const gesendet: string[] = [],
    echt = fetch
  vi.stubGlobal('fetch', async (u: string, o?: { body: string }) => {
    if (o) gesendet.push(o.body)
    return echt(u, o as RequestInit)
  })
  const a = await open(d)
  expect(a.s.peek().st.rec.has('我')).toBe(true)
  const v = await import('./voices')
  await v.saveVoice('f/0-0/我', 'f', new Blob(['geheim'], { type: 'audio/webm' }))
  await a.s.log([rev])
  await a.s.sync()
  expect(await a.s.voices()!.count()).toBe(1)
  expect(gesendet.join()).not.toMatch(/geheim|f\/0-0/)
  user = 'u2'
  const b = await open(d)
  expect(await b.s.voices()!.count()).toBe(0)
  user = 'u1'
  const c = await open(d)
  expect(await c.s.voices()!.count()).toBe(1)
  await c.s.reset()
  expect(await c.s.voices()!.count()).toBe(0)
})
