import { expect, test, type Page } from '@playwright/test'

type Server = {
  state: 'in' | 'out'
  got: { id: string; k: string; [k: string]: unknown }[]
  reject: string[]
}
async function open(page: Page, seed: object[] = []): Promise<Server> {
  const s: Server = { state: 'in', got: [], reject: [] }
  await page.route('**/.auth/me', (r) =>
    r.fulfill({
      json: {
        clientPrincipal:
          s.state === 'in'
            ? { userId: 'u1', userDetails: 'test@example.com', userRoles: ['authenticated', 'learner'] }
            : null,
      },
    }),
  )
  let sent = false
  await page.route('**/api/sync', async (r) => {
    const events = r.request().postDataJSON().events as Server['got']
    s.got.push(...events)
    await r.fulfill({ json: { events: sent ? [] : seed, cursor: 1, more: false, rejected: [] } })
    sent = true
  })
  await page.goto('/')
  return s
}
const T = Date.now() - 86400000
const placed = [{ id: 'd', t: T, k: 'done' }]
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })

test('Einstufung wird je Seite gespeichert und nach dem Neuladen fortgesetzt', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Einstufung starten' }).click()
  await page.getByRole('button', { name: 'Weiter', exact: true }).click()
  await expect(page.getByText(/^2 \/ /)).toBeVisible()
  await page.reload()
  await expect(page.getByText(/^2 \/ /)).toBeVisible()
  await page.getByRole('button', { name: 'Rest ist unbekannt' }).click()
  await expect(heading(page, 'Heute')).toBeVisible()
})

test('Karte bewerten, zurücknehmen und pausieren', async ({ page }) => {
  await open(page, placed)
  await page.getByRole('button', { name: 'Jetzt lernen' }).click()
  const word = page.locator('.big')
  const first = await word.innerText()
  await page.getByRole('button', { name: 'Aufdecken' }).click()
  await page.keyboard.press('3')
  await expect(word).not.toHaveText(first)
  await page.getByRole('button', { name: 'Letzte Antwort zurücknehmen' }).click()
  await expect(word).toHaveText(first)
  await expect(page.getByText('Neues Wort')).toBeVisible()
  await page.getByRole('button', { name: 'Aufdecken' }).click()
  await page.getByRole('button', { name: 'Diese Karte pausieren' }).click()
  await expect(word).not.toHaveText(first)
  await page.getByRole('button', { name: 'Beenden' }).click()
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await page.getByRole('button', { name: `${first} fortsetzen` }).click()
  await expect(heading(page, 'Deine Korrekturen')).toBeHidden()
})

test('Zurück im Browser bleibt in der App', async ({ page }) => {
  await open(page, placed)
  await page.getByRole('button', { name: 'Wörter', exact: true }).click()
  await page.getByLabel('Wörterbuch durchsuchen').fill('银行')
  await page.getByRole('button', { name: /银行/ }).first().click()
  await expect(heading(page, '银行')).toBeVisible()
  await page.goBack()
  await expect(heading(page, 'Wörter')).toBeVisible()
  await page.goBack()
  await expect(heading(page, 'Heute')).toBeVisible()
  await page.goForward()
  await expect(heading(page, 'Wörter')).toBeVisible()
})

test('abgelaufene Anmeldung unterbricht die Lerneinheit nicht', async ({ page }) => {
  const s = await open(page, placed)
  await page.getByRole('button', { name: 'Jetzt lernen' }).click()
  s.state = 'out'
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await page.getByRole('button', { name: 'Aufdecken' }).click()
  await page.getByRole('button', { name: /Gut/ }).click()
  await page.getByRole('button', { name: 'Beenden' }).click()
  await expect(page.getByText('Deine Anmeldung ist abgelaufen')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Heute schon 1 Antworten')).toBeVisible()
  s.state = 'in'
  await page.reload()
  await expect.poll(() => s.got.filter((e) => e.k === 'rev').length).toBe(1)
})

test('Grammatik, Lesen und Statistik lassen sich öffnen', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await open(page, placed)
  for (const n of ['Lesen', 'Grammatik', 'Statistik']) {
    await page.getByRole('button', { name: n, exact: true }).click()
    await expect(heading(page, n)).toBeVisible()
  }
  await page.getByRole('button', { name: 'Lesen', exact: true }).click()
  await page
    .getByRole('button', { name: /Geschichte/ })
    .first()
    .click()
  await page.getByRole('button', { name: 'Fertig gelesen' }).click()
  await expect(page.getByText('1 Texte gelesen')).toBeVisible()
  expect(errors).toEqual([])
})
