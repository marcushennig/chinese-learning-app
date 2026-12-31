import test from 'node:test'
import assert from 'node:assert/strict'
import { rank, STALE } from './rank.js'
import { tableStore } from './tables.js'

const memory = () => {
  const m = new Map()
  return {
    setRank: async (user, row, at) => void m.set(user, { user, row, at }),
    dropRank: async (user) => void m.delete(user),
    ranks: async () => [...m.values()],
  }
}
const real =
  process.env.TEST_STORAGE && tableStore(process.env.TEST_STORAGE, { allowInsecureConnection: true })
if (real) await real.client.createTable()
const n = Date.now(),
  A = `a${n}`,
  B = `b${n}`
const head = (id, roles = ['learner']) =>
  Buffer.from(JSON.stringify({ userId: id, userRoles: roles, userDetails: 'geheim@example.com' })).toString(
    'base64',
  )
const row = (name, o) => ({ name, ava: '🐼', week: 2900, n: 12, chars: 300, hsk: 2.7, ...o })
const send = (store, u, me, o = {}) =>
  rank({ header: head(u), body: { expectedUser: u, me, ...o }, store, now: o.now ?? n })
const mine = (r) => r.jsonBody.list.filter((x) => /^(Anna|Ben)$/.test(x.name))

test('Rangliste: nur Teilnehmer, ohne ID und Mailadresse, Abmelden löscht', async () => {
  const store = real || memory()
  await send(store, A, row('Anna'))
  const r = await send(store, B, row('Ben', { n: 5 }))
  assert.deepEqual(
    mine(r)
      .map((x) => [x.name, x.n, x.me])
      .sort(),
    [
      ['Anna', 12, false],
      ['Ben', 5, true],
    ],
  )
  const text = JSON.stringify(r.jsonBody)
  for (const s of [A, B, 'geheim']) assert.ok(!text.includes(s), s)
  assert.deepEqual((await send(store, A, null)).jsonBody.list, [])
  assert.deepEqual((await send(store, A, null)).status, 200)
  assert.deepEqual(
    mine(await send(store, B, row('Ben'))).map((x) => x.name),
    ['Ben'],
  )
  // lange nicht da
  await send(store, A, row('Anna'), { now: n - STALE - 1 })
  assert.equal(mine(await send(store, B, row('Ben'))).length, 1)
  await send(store, A, null)
  await send(store, B, null)
})
test('Rangliste: Zugriff und Form werden geprüft', async () => {
  const store = memory()
  const b = { expectedUser: A, me: row('Anna') }
  assert.equal((await rank({ header: head(A, []), body: b, store })).status, 403)
  assert.equal((await rank({ header: head(B), body: b, store })).status, 409)
  for (const me of [
    undefined,
    row('  '),
    row('Anna', { ava: 'https://example.com/x.jpg' }),
    row('Anna', { n: -1 }),
    row('Anna', { hsk: 'x' }),
  ])
    assert.equal((await send(store, A, me)).status, 400)
  const r = await send(store, A, row(' A\n\u202eb '.padEnd(60, 'c')))
  assert.match(r.jsonBody.list[0].name, /^A b c{20}$/)
})
