// Speichern, Abgleich und Anmeldung mit nachgestelltem Server
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

type Body = { since: number; events: { id: string; k: string }[] }
let session: 'in' | 'out' | 'uninvited' | 'offline',
  sent: Body[],
  reply: (b: Body) => object,
  reload: ReturnType<typeof vi.fn>
let local: Map<string, string>
const user = (roles: string[]) => ({ userId: 'u1', userDetails: 'a@example.com', userRoles: roles })

beforeEach(() => {
  session = 'in'
  sent = []
  reply = () => ({ events: [], cursor: 7, more: false, rejected: [] })
  reload = vi.fn()
  local = new Map()
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => local.get(k) ?? null,
    setItem: (k: string, v: string) => local.set(k, v),
    removeItem: (k: string) => local.delete(k),
  })
  vi.stubGlobal('location', { reload, assign: vi.fn() })
  vi.stubGlobal('addEventListener', vi.fn())
  vi.stubGlobal('document', { addEventListener: vi.fn() })
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.stubGlobal('fetch', async (url: string, o?: { body: string }) => {
    if (session === 'offline') throw new TypeError('offline')
    if (url === '/.auth/me')
      return Response.json({
        clientPrincipal: session === 'in' ? user(['learner']) : session === 'uninvited' ? user([]) : null,
      })
    const b = JSON.parse(o!.body) as Body
    sent.push(b)
    return Response.json(reply(b))
  })
})
afterEach(() => vi.unstubAllGlobals())

/** Startet die App wie nach einem Neuladen. */
async function start() {
  vi.resetModules()
  const { default: Dexie } = await import('dexie')
  Dexie.dependencies.indexedDB = indexedDB
  Dexie.dependencies.IDBKeyRange = IDBKeyRange
  const s = await import('./store')
  await s.boot()
  await vi.waitFor(() => expect(['busy']).not.toContain(s.peek().sync?.state))
  return s
}
const rev = { k: 'rev', z: '我', g: 3, ms: 1 } as const

test('Antworten überstehen einen Neustart und werden einmal gesendet', async () => {
  let s = await start()
  await s.log([rev])
  await s.sync()
  expect(sent.flatMap((b) => b.events)).toHaveLength(1)
  s = await start()
  expect(s.peek().st.rec.has('我')).toBe(true)
  expect(sent.flatMap((b) => b.events)).toHaveLength(1)
  expect(sent.at(-1)!.since).toBe(7)
})
test('abgelaufene Anmeldung: weiterlernen, auch nach Neustart, danach nachreichen', async () => {
  let s = await start()
  session = 'out'
  await s.log([rev])
  await s.sync()
  expect(s.peek()).toMatchObject({ ready: true, sync: { state: 'out', open: 1 } })
  s = await start()
  expect(s.peek().ready).toBe(true)
  expect(s.peek().st.rec.has('我')).toBe(true)
  session = 'in'
  await s.sync()
  expect(s.peek().sync).toMatchObject({ state: 'ok', open: 0 })
})
test('ohne Konto, nach Abmelden oder ohne Einladung bleibt die App gesperrt', async () => {
  session = 'out'
  expect((await start()).peek().ready).toBe(false)
  session = 'in'
  const s = await start()
  s.logout()
  session = 'out'
  expect((await start()).peek().ready).toBe(false)
  session = 'in'
  const t = await start()
  session = 'uninvited'
  await t.sync()
  expect(t.peek().ready).toBe(false)
  expect((await start()).peek().ready).toBe(false)
})
test('abgelehnte Einträge blockieren nicht und werden nicht erneut gesendet', async () => {
  const s = await start()
  const [bad] = await s.log([rev, { ...rev, z: '你' }])
  reply = (b) => ({
    events: [],
    cursor: 7,
    more: false,
    rejected: b.events.some((e) => e.id === bad.id) ? [bad.id] : [],
  })
  await s.sync()
  expect(s.peek().sync).toMatchObject({ state: 'ok', open: 0, rejected: 1 })
  sent = []
  await s.sync()
  expect(sent[0].events).toEqual([])
})
test('defekte Einträge vom Server und aus Dateien richten keinen Schaden an', async () => {
  reply = () => ({
    events: [
      { id: 'kaputt', t: 1, k: 'rev' },
      { id: 'neu', t: 1, k: 'zukunft' },
    ],
    cursor: 7,
    more: false,
  })
  let s = await start()
  const file = (events: object[]) => new File([JSON.stringify({ app: 'hanzi', events })], 'x.json')
  expect(
    await s.importJson(
      file([
        { id: 'a', t: 1, k: 'rev' },
        { id: 'b', t: 1, ...rev },
        { id: 'b', t: 1, ...rev },
      ]),
    ),
  ).toEqual({ added: 1, skipped: 1 })
  s = await start()
  expect(s.peek()).toMatchObject({ ready: true })
  expect(
    s
      .peek()
      .evs.map((e) => e.id)
      .sort(),
  ).toEqual(['b', 'neu'])
})
test('ohne Netz mit dem gemerkten Konto', async () => {
  await start()
  session = 'offline'
  const s = await start()
  expect(s.peek()).toMatchObject({ ready: true, sync: { state: 'error' } })
})
