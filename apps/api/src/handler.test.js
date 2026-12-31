import test from 'node:test'
import assert from 'node:assert/strict'
import { oldPhotos, usable, valid } from './events.js'
import { handle, principal } from './handler.js'
import { tableStore } from './tables.js'
const memory = () => {
  const m = []
  return {
    async add(u, evs, st) {
      for (const e of evs) m.push({ u, st, e })
    },
    async list(u, s, n) {
      return m
        .filter((r) => r.u === u && r.st >= s)
        .sort((a, b) => a.st - b.st)
        .slice(0, n)
    },
  }
}
// Mit TEST_STORAGE (z. B. Azurite) laufen dieselben Tests gegen Table Storage; jeder Test nutzt eigene Nutzer.
const real =
  process.env.TEST_STORAGE && tableStore(process.env.TEST_STORAGE, { allowInsecureConnection: true })
if (real) await real.client.createTable()
let run = Date.now()
const setup = () => {
  const n = run++
  return { store: real || memory(), a: `a${n}`, b: `b${n}` }
}
const head = (id, roles = ['anonymous', 'authenticated', 'learner']) =>
  Buffer.from(JSON.stringify({ userId: id, userRoles: roles })).toString('base64')
const ev = (id, t = 1) => ({ id, t, k: 'rev', z: '买', g: 3, ms: 10 })
test('ohne Einladung kein Zugriff', async () => {
  for (const h of [null, 'kaputt', head('a', ['authenticated'])])
    assert.equal((await handle({ header: h, body: {}, store: memory() })).status, 403)
  assert.equal(principal(head('a')), 'a')
})
test('ein Kontowechsel verhindert Lesen und Schreiben unter dem falschen Konto', async () => {
  const { store, a, b } = setup()
  const r = await handle({ header: head(b), body: { expectedUser: a, events: [ev('falsch')] }, store })
  assert.equal(r.status, 409)
  assert.equal(
    (await handle({ header: head(b), body: { expectedUser: b, events: [] }, store })).jsonBody.events.length,
    0,
  )
  assert.equal((await handle({ header: head(a), body: { events: [] }, store })).status, 409)
})
const ids = (r) => [...new Set(r.jsonBody.events.map((e) => e.id))].sort()
test('jeder sieht nur seine Daten, eine wiederholte Sendung ändert nichts', async () => {
  const { store, a, b } = setup(),
    send = (u, events, since, now) =>
      handle({ header: head(u), body: { expectedUser: u, since, events }, store, now })
  await send(a, [ev('1'), ev('2'), ev('2')], 0, 1e9)
  await send(a, [ev('1'), ev('2')], 0, 1e9 + 1)
  assert.deepEqual(ids(await send(a, [], 0, 2e9)), ['1', '2'])
  assert.equal((await send(b, [], 0, 2e9)).jsonBody.events.length, 0)
})
test('nur Neues seit dem letzten Abgleich', async () => {
  const { store, a } = setup(),
    send = (events, since, now) =>
      handle({ header: head(a), body: { expectedUser: a, since, events }, store, now })
  await send([ev('alt')], 0, 1e12)
  await send([ev('neu')], 0, 1e12 + 9e6)
  const r = await send([], 1e12 + 1, 1e12 + 2e7)
  assert.deepEqual(ids(r), ['neu'])
  assert.equal(r.jsonBody.events[0].z, '买')
})
test('mehrere Seiten kommen vollständig an', async () => {
  const { store, a } = setup()
  for (let p = 0; p < 6; p++)
    await handle({
      header: head(a),
      body: { expectedUser: a, since: 0, events: Array.from({ length: 500 }, (_, i) => ev(`${p}-${i}`)) },
      store,
      now: 1e9 + p,
    })
  const got = new Set()
  let since = 0,
    more = true,
    rounds = 0
  while (more && rounds++ < 20) {
    const r = await handle({ header: head(a), body: { expectedUser: a, since, events: [] }, store, now: 2e9 })
    r.jsonBody.events.forEach((e) => got.add(e.id))
    since = r.jsonBody.cursor
    more = r.jsonBody.more
  }
  assert.equal(got.size, 3000)
})
test('unbrauchbare Sendungen werden abgelehnt', async () => {
  for (const events of [Array(501).fill(ev('1')), 'x'])
    assert.equal(
      (await handle({ header: head('a'), body: { expectedUser: 'a', events }, store: memory() })).status,
      400,
    )
})
test('ein fehlerhafter Eintrag hält die übrigen nicht auf', async () => {
  const { store, a } = setup()
  const events = [ev('gut'), { id: 'leer' }, ev('a/b'), { ...ev('ohne-wort'), z: undefined }, null]
  const r = await handle({ header: head(a), body: { expectedUser: a, events }, store, now: 1e9 })
  assert.equal(r.status, 200)
  assert.deepEqual(r.jsonBody.rejected, ['leer', 'a/b', 'ohne-wort', ''])
  assert.deepEqual(ids(r), ['gut'])
})
test('Ereignisse: Form wird je Art geprüft, neue Arten bleiben berechenbar', () => {
  const b = { id: 'x', t: 1 }
  for (const e of [
    { ...b, k: 'mark', z: '我', pause: true },
    { ...b, k: 'undo', x: 'y' },
    { ...b, k: 'set', v: { en: true } },
  ])
    assert.ok(valid(e) && usable(e), e.k)
  for (const e of [
    { ...b, k: 'rev', g: 3, ms: 1 },
    { ...b, k: 'rev', z: '我', g: 7, ms: 1 },
    { ...b, k: 'set', v: null },
    { ...b, k: 'text', x: 'a' },
    { ...b, k: 'mark', z: '我', pause: 'ja' },
  ])
    assert.ok(!valid(e) && !usable(e), JSON.stringify(e))
  assert.ok(usable({ ...b, k: 'zukunft' }) && !valid({ ...b, k: 'zukunft' }))
  assert.ok(!valid({ ...b, k: 'constructor' }))
})

test('ein ersetztes oder entferntes Profilfoto wird wirklich gelöscht', async () => {
  const pic = (x) => 'data:image/jpeg;base64,' + x.repeat(40)
  const s = (id, t, ava) => ({ id, t, k: 'set', v: { ava, en: true } })
  assert.deepEqual(
    oldPhotos([s('a', 1, pic('A')), s('b', 3, pic('B')), s('c', 2, '🐼')]).map((e) => e.id),
    ['a'],
  )
  if (!real) return
  const { store, a } = setup(),
    send = (events, now) => handle({ header: head(a), body: { expectedUser: a, events }, store, now })
  await send([s('eins', 1, pic('A')), ev('antwort')], 1e9)
  let r = await send([s('zwei', 2, pic('B'))], 1e9 + 1)
  const text = () => JSON.stringify(r.jsonBody.events)
  assert.ok(!text().includes('AAAA') && text().includes('BBBB'))
  r = await send([s('drei', 3, '')], 1e9 + 2)
  assert.ok(!text().includes('BBBB'))
  assert.deepEqual(ids(r), ['antwort', 'drei', 'eins', 'zwei'])
  assert.ok(r.jsonBody.events.filter((e) => e.k === 'set').every((e) => e.v.en === true && valid(e)))
})
