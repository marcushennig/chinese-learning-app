// Nachgestellte Anmeldung und der echte Abgleich mit einem Speicher im Arbeitsspeicher
import type { BrowserContext, Page } from '@playwright/test'
import { handle } from '../../api/src/handler.js'
import { memory } from '../../api/src/memory.js'

const header = Buffer.from(JSON.stringify({ userId: 'u1', userRoles: ['learner'] })).toString('base64')
export type Store = ReturnType<typeof memory>
export async function serve(c: BrowserContext, store: Store) {
  await c.route('**/.auth/me', (r) =>
    r.fulfill({
      json: {
        clientPrincipal: {
          userId: 'u1',
          userDetails: 'test@example.com',
          userRoles: ['authenticated', 'learner'],
        },
      },
    }),
  )
  await c.route('**/api/rank', (r) => r.fulfill({ json: { list: [] } }))
  await c.route('**/api/sync', async (r) => {
    const x = await handle({ header, body: r.request().postDataJSON(), store })
    await r.fulfill({ status: x.status, json: x.jsonBody }).catch(() => {})
  })
}
export const placed = async () => {
  const s = memory()
  await s.add('u1', [{ id: 'd', t: Date.now() - 86400000, k: 'done' }], Date.now() - 86400000)
  return s
}
/** Öffnet die App direkt an einer Stelle, als wäre man dort auf einem anderen Gerät gewesen. */
export async function openAt(page: Page, view: object, store?: Store) {
  const s = store ?? (await placed())
  await serve(page.context(), s)
  await s.putSpot('u1', { rev: 1, v: { n: 1, dev: 'anderes', at: Date.now(), view, box: null, page: null } })
  await page.goto('/')
  return s
}
