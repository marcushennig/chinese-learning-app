import { app } from '@azure/functions'
import { ai } from './ai.js'
import { handle } from './handler.js'
import { page } from './page.js'
import { rank } from './rank.js'
import { tableStore } from './tables.js'

let store
const open = () => {
  if (!process.env.STORAGE_CONNECTION) throw new Error('STORAGE_CONNECTION fehlt')
  return (store ??= tableStore(process.env.STORAGE_CONNECTION))
}
const route = (name, run) =>
  app.http(name, {
    methods: ['POST'],
    authLevel: 'anonymous',
    route: name,
    handler: async (req, ctx) => {
      try {
        return await run({
          header: req.headers.get('x-ms-client-principal'),
          body: await req.json().catch(() => null),
        })
      } catch (e) {
        ctx.error(e)
        return { status: 500, jsonBody: { error: 'Server-Fehler. Bitte später noch einmal versuchen.' } }
      }
    },
  })
route('sync', (q) => handle({ ...q, store: open() }))
route('rank', (q) => rank({ ...q, store: open() }))
route('ai', (q) => ai({ ...q, counter: (u, d) => open().count(u, d) }))
route('page', (q) => page({ ...q, counter: (u, d) => open().count(u, d, 'page') }))
