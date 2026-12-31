import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'
import { webcrypto } from 'node:crypto'

test('Erweiterung trennt Konten, alte Daten und ausstehende Änderungen', async () => {
  const [script, dict, lex] = await Promise.all([
    readFile('dist/background.js', 'utf8'),
    readFile('dist/dict.json', 'utf8'),
    readFile('dist/lex.csv', 'utf8'),
  ])
  let user = 'a',
    available = true,
    failSync = true,
    listener
  const data = { host: 'https://app.test', evs: [{ id: 'legacy', t: 1, k: 'done' }] }
  const uploaded = { a: [], b: [] }
  const chrome = {
    storage: {
      local: {
        async get(keys) {
          return Object.fromEntries(
            (Array.isArray(keys) ? keys : [keys]).map((key) => [key, structuredClone(data[key])]),
          )
        },
        async set(values) {
          Object.assign(data, structuredClone(values))
        },
      },
    },
    runtime: {
      id: 'test',
      getURL: (name) => `extension://${name}`,
      onMessage: {
        addListener(fn) {
          listener = fn
        },
      },
    },
    action: { onClicked: { addListener() {} } },
  }
  const request = async (url, options) => {
    if (url === 'extension://dict.json') return new Response(dict)
    if (url === 'extension://lex.csv') return new Response(lex)
    if (url.endsWith('/.auth/me')) {
      if (!available) throw new Error('offline')
      return Response.json({
        clientPrincipal: { userId: user, userDetails: `${user}@example.com`, userRoles: ['learner'] },
      })
    }
    if (url.endsWith('/api/sync')) {
      const body = JSON.parse(options.body)
      if (body.expectedUser !== user) return Response.json({}, { status: 409 })
      if (failSync) return Response.json({}, { status: 503 })
      uploaded[user].push(...body.events)
      return Response.json({ events: [], cursor: 0, more: false })
    }
    throw new Error(`Unexpected URL: ${url}`)
  }
  runInNewContext(script, {
    chrome,
    fetch: request,
    Response,
    AbortSignal,
    crypto: webcrypto,
    console: { error() {} },
  })
  const send = (message) => new Promise((resolve) => listener(message, { id: 'test' }, resolve))
  const key = (id) => `profile:${JSON.stringify(['https://app.test', id])}`

  await send({ k: 'act', z: '我', know: true })
  assert.match((await send({ k: 'sync' })).error, /503/)
  assert.equal(data[key('a')].open.length, 1)
  assert.ok(!data[key('a')].evs.some((event) => event.id === 'legacy'))

  user = 'b'
  failSync = false
  await send({ k: 'sync' })
  assert.equal(uploaded.b.length, 0)
  await send({ k: 'act', z: '你', know: true })
  await send({ k: 'sync' })
  assert.deepEqual(
    uploaded.b.map((event) => event.z),
    ['你'],
  )
  assert.equal(data[key('a')].open.length, 1)

  user = 'a'
  await send({ k: 'sync' })
  assert.deepEqual(
    uploaded.a.map((event) => event.z),
    ['我'],
  )
  assert.equal(data[key('a')].open.length, 0)
  available = false
  assert.ok((await send({ k: 'seg', texts: ['我'] })).error)
})
