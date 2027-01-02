// Gemerkte Stelle und sparsamer Abgleich
import test from 'node:test'
import assert from 'node:assert/strict'
import { handle } from './handler.js'
import { memory } from './memory.js'
import { MAX } from './spot.js'
import { tableStore } from './tables.js'

const real =
  process.env.TEST_STORAGE && tableStore(process.env.TEST_STORAGE, { allowInsecureConnection: true })
if (real) await real.client.createTable().catch(() => {})
let run = Date.now() + 5e6
const user = () => `s${run++}`
const head = (id) => Buffer.from(JSON.stringify({ userId: id, userRoles: ['learner'] })).toString('base64')
const ev = (id, t = 1) => ({ id, t, k: 'rev', z: '朋友', g: 3, ms: 2100 })
const size = (x) => Buffer.byteLength(JSON.stringify(x))
/** Ein Gerät: merkt sich Zeiger, Fingerabdruck und was es hat. */
function device(store, u) {
  let since = 0,
    mark = ''
  const have = new Set(),
    bytes = { up: 0, down: 0 }
  return {
    have,
    bytes,
    async sync(events, now, lost = false) {
      for (const e of events) have.add(e.id)
      for (;;) {
        const body = { expectedUser: u, since, mark, events }
        const { jsonBody: r } = await handle({ header: head(u), body, store, now })
        bytes.up += size(body)
        bytes.down += size(r)
        if (lost) return r
        for (const e of r.events) have.add(e.id)
        since = r.cursor
        mark = r.mark
        events = []
        if (!r.more) return r
      }
    },
  }
}

test('Üben braucht kaum Daten, ein Abgleich ohne Neues fast keine', async () => {
  const u = user(),
    d = device(real || memory(), u)
  let now = 1.8e12
  for (let i = 0; i < 60; i++) await d.sync([ev(crypto.randomUUID(), now)], (now += 10000))
  assert.ok(d.bytes.down < 10000, `herunter ${d.bytes.down}`)
  await d.sync(
    Array.from({ length: 500 }, () => ev(crypto.randomUUID())),
    (now += 1e6),
  )
  for (const pause of [6e4, 6e5, 3.6e7]) assert.ok(size(await d.sync([], (now += pause))) < 1000)
})
test('zwei Geräte haben am Ende alles, auch bei verspäteten und verlorenen Sendungen', async () => {
  const store = real || memory(),
    u = user(),
    a = device(store, u),
    b = device(store, u)
  const T = 1.8e12
  await a.sync([ev('a1')], T)
  await b.sync([ev('b1')], T + 1000)
  await a.sync([], T + 2000)
  // Eine Sendung, deren Serverzeit vor dem letzten Abgleich von a liegt, aber später sichtbar wird
  await store.add(u, [ev('spaet')], T + 1500)
  await a.sync([ev('a2')], T + 3000)
  assert.deepEqual([...a.have].sort(), ['a1', 'a2', 'b1', 'spaet'])
  // Die Antwort des Servers geht verloren, dieselben Einträge werden noch einmal gesendet.
  await b.sync([ev('b2')], T + 4000, true)
  await b.sync([ev('b2')], T + 5000)
  await a.sync([], T + 4e5)
  await b.sync([], T + 5e5)
  for (const d of [a, b]) assert.deepEqual([...d.have].sort(), ['a1', 'a2', 'b1', 'b2', 'spaet'])
  const c = device(store, u)
  await c.sync([], T + 9e5)
  assert.equal(c.have.size, 5)
})
test('mehr als eine Seite kommt auch mit Fingerabdruck vollständig an', async () => {
  const store = real || memory(),
    u = user()
  for (let p = 0; p < 5; p++)
    await store.add(
      u,
      Array.from({ length: 500 }, (_, i) => ev(`${p}-${i}`)),
      1e9 + p,
    )
  const d = device(store, u)
  await d.sync([], 2e9)
  assert.equal(d.have.size, 2500)
})

const ask = (store, u, spot) =>
  handle({ header: head(u), body: { expectedUser: u, since: 0, events: [], spot }, store, now: 1e12 }).then(
    (r) => r.jsonBody,
  )
const box = (fid, vals, fix) => ({ key: 'learn', fid, vals, ...(fix ? { fix } : {}) })
test('Stelle: Nummer schützt vor Überschreiben, der Stapel kommt nur einmal', async () => {
  const store = real || memory(),
    u = user()
  assert.equal((await ask(store, u, undefined)).spot, undefined)
  assert.deepEqual((await ask(store, u, { base: 0 })).spot, { rev: 0 })
  assert.deepEqual((await ask(store, u, { base: 0, v: { box: box('x', { i: 1 }, { c: [1] }) } })).spot, {
    rev: 1,
  })
  assert.deepEqual((await ask(store, u, { base: 1, v: { box: box('x', { i: 2 }) } })).spot, { rev: 2 })
  // Ein anderes Gerät kennt erst Nummer 1
  const r = await ask(store, u, { base: 1, v: { box: null } })
  assert.deepEqual(r.spot, { rev: 2, v: { box: { ...box('x', { i: 2 }), fix: { c: [1] } } } })
  assert.deepEqual((await ask(store, u, { base: 2, v: { box: box('neu', { i: 0 }) } })).spot, {
    rev: 2,
    need: true,
  })
  assert.deepEqual((await ask(store, u, { base: 2, v: null })).spot, { rev: 3 })
  assert.deepEqual((await ask(store, u, { base: 0 })).spot, { rev: 3, v: null })
  assert.deepEqual((await ask(store, u, { base: 0 })).events, [])
})
test('Stelle: gleichzeitige Sendungen, falsche Form, fremdes Konto', async () => {
  const store = real || memory(),
    u = user()
  const both = await Promise.all([1, 2].map((n) => ask(store, u, { base: 0, v: { n } })))
  assert.equal(both.filter((r) => r.spot.rev === 1 && !('v' in r.spot)).length, 1)
  for (const v of ['x', [1], 7, { t: 'x'.repeat(MAX) }])
    assert.deepEqual((await ask(store, u, { base: 1, v })).spot, { rev: 1 })
  assert.equal((await ask(store, u, { base: '1' })).spot, undefined)
  assert.deepEqual((await ask(store, user(), { base: 0 })).spot, { rev: 0 })
})

test('zwei Sendungen desselben Geräts überholen sich: die neuere gilt', async () => {
  const store = real || memory(),
    u = user(),
    v = (at, dev = 'a') => ({ n: 1, dev, at, view: { v: 'home' }, box: null, page: null }),
    ask = async (base, x) =>
      (
        await handle({
          header: head(u),
          body: { expectedUser: u, since: 0, events: [], spot: { base, v: x } },
          store,
        })
      ).jsonBody.spot
  assert.deepEqual(await ask(0, v(1)), { rev: 1 })
  assert.deepEqual(await ask(0, v(2)), { rev: 2 })
  assert.equal((await ask(0, v(1))).v.at, 2)
  assert.equal((await ask(0, v(9, 'b'))).v.at, 2)
})
