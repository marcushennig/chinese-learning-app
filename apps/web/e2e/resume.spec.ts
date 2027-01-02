// Weitermachen nach Neustart und Gerätewechsel, Comics ohne Netz. Der Abgleich ist der echte Server-Code.
import { devices, expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { handle } from '../../api/src/handler.js'
import { memory } from '../../api/src/memory.js'

const header = Buffer.from(JSON.stringify({ userId: 'u1', userRoles: ['learner'] })).toString('base64')
type Store = ReturnType<typeof memory>
async function serve(c: BrowserContext, store: Store) {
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
const placed = async () => {
  const s = memory()
  await s.add('u1', [{ id: 'd', t: Date.now() - 86400000, k: 'done' }], Date.now() - 86400000)
  return s
}
const answers = async (s: Store) => (await s.list('u1', 0, 999)).map((r) => r.e).filter((e) => e.k === 'rev')
const word = (p: Page) => p.locator('.big')
const show = (p: Page) => p.getByRole('button', { name: 'Aufdecken' })

test('neu laden: verdeckte und aufgedeckte Karte, Zurücknehmen geht weiter', async ({ page, context }) => {
  const s = await placed()
  await serve(context, s)
  await page.goto('/')
  await page.getByRole('button', { name: 'Jetzt lernen' }).click()
  const first = await word(page).innerText()
  await show(page).click()
  await page.keyboard.press('3')
  await expect(word(page)).not.toHaveText(first)
  const second = await word(page).innerText()
  await page.reload()
  await expect(word(page)).toHaveText(second)
  await expect(show(page)).toBeVisible()
  await show(page).click()
  await page.reload()
  await expect(word(page)).toHaveText(second)
  await expect(page.getByRole('button', { name: 'Diese Karte pausieren' })).toBeVisible()
  await page.getByRole('button', { name: 'Letzte Antwort zurücknehmen' }).click()
  await expect(word(page)).toHaveText(first)
  await expect(show(page)).toBeVisible()
})

const LAPTOP = { viewport: { width: 1280, height: 800 } },
  PHONE = { ...devices['Pixel 7'], defaultBrowserType: undefined }
async function device(browser: Browser, s: Store, o: object) {
  const c = await browser.newContext({ baseURL: 'http://127.0.0.1:4180', serviceWorkers: 'block', ...o })
  await serve(c, s)
  const p = await c.newPage()
  await p.goto('/')
  return p
}
/** Wie App-Wechsel oder Bildschirmsperre */
const visible = (p: Page, on: boolean) =>
  p.evaluate((v) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v })
    document.dispatchEvent(new Event('visibilitychange'))
  }, on ? 'visible' : 'hidden') // prettier-ignore

test('vom Laptop aufs Handy und zurück, jede Antwort zählt einmal', async ({ browser }, info) => {
  test.skip(info.project.name !== 'computer', 'benutzt selbst beide Größen')
  const s = await placed(),
    laptop = await device(browser, s, LAPTOP)
  await laptop.getByRole('button', { name: 'Jetzt lernen' }).click()
  for (let i = 0; i < 3; i++) {
    const z = await word(laptop).innerText()
    await show(laptop).click()
    await laptop.keyboard.press('3')
    await expect(word(laptop)).not.toHaveText(z)
  }
  const fourth = await word(laptop).innerText()
  await show(laptop).click()
  await visible(laptop, false)
  await expect.poll(async () => (await s.getSpot('u1'))?.v?.box?.vals.card?.[1].step).toBe('show')

  const phone = await device(browser, s, PHONE)
  await expect(word(phone)).toHaveText(fourth)
  await expect(phone.getByRole('button', { name: 'Diese Karte pausieren' })).toBeVisible()
  await phone.keyboard.press('3')
  await expect(word(phone)).not.toHaveText(fourth)
  const fifth = await word(phone).innerText()
  await visible(phone, false)
  await expect.poll(async () => (await answers(s)).length).toBe(4)

  await visible(laptop, true)
  await expect(word(laptop)).toHaveText(fifth)
  await show(laptop).click()
  await laptop.keyboard.press('3')
  await expect(word(laptop)).not.toHaveText(fifth)
  await visible(laptop, false)
  await expect.poll(async () => (await answers(s)).length).toBe(5)
  const z = (await answers(s)).map((e) => 'z' in e && e.z)
  expect(new Set(z).size).toBe(5)
})

test('wer gerade tippt, wird gefragt statt umgeleitet', async ({ browser }, info) => {
  test.skip(info.project.name !== 'computer', 'benutzt selbst beide Größen')
  const s = await placed(),
    laptop = await device(browser, s, LAPTOP),
    phone = await device(browser, s, PHONE)
  await phone.getByRole('button', { name: 'Wörter', exact: true }).click()
  await expect.poll(async () => (await s.getSpot('u1'))?.v?.view.v).toBe('dict')
  await laptop.getByRole('button', { name: 'Jetzt lernen' }).click()
  const z = await word(laptop).innerText()
  // Die Nummer des Laptops ist veraltet. Er fragt nach, statt etwas zu überschreiben.
  await expect(word(laptop)).toHaveText(z)
  await visible(laptop, false)
  await visible(laptop, true)
  await laptop.mouse.click(5, 400)
  await show(laptop).click()
  await expect.poll(async () => (await s.getSpot('u1'))?.v?.view.v).toBe('learn')
  // Jetzt ist das Handy dran: Es wird gerade benutzt und hat eine eigene Übung offen.
  await phone.getByRole('button', { name: 'Heute', exact: true }).click()
  await phone.getByRole('button', { name: 'Jetzt lernen' }).click()
  const hint = phone.getByText('Auf einem anderen Gerät ging es weiter.')
  await expect(hint).toBeVisible()
  const mine = await word(phone).innerText()
  expect(mine).toBeTruthy()
  await phone.getByRole('button', { name: 'Dort weitermachen' }).click()
  await expect(hint).toBeHidden()
  await expect(word(phone)).toHaveText(z)
  await expect(phone.getByRole('button', { name: 'Diese Karte pausieren' })).toBeVisible()
})

test('angefangene Übung wird auf „Heute“ angeboten, Comic merkt sich das Bild', async ({ page, context }) => {
  const s = await placed()
  await serve(context, s)
  await page.goto('/')
  await page.getByRole('button', { name: 'Jetzt lernen' }).click()
  await show(page).click()
  const z = await word(page).innerText()
  await page.goBack()
  await page.getByRole('button', { name: 'Fortsetzen' }).click()
  await expect(word(page)).toHaveText(z)
  await page.goBack()
  await page.getByRole('button', { name: 'Verwerfen' }).click()
  await expect(page.getByText('Angefangene Übung')).toBeHidden()

  await page.getByRole('button', { name: 'Lesen', exact: true }).click()
  await page.locator('.ccard').click()
  await page.getByRole('button', { name: /别回头/ }).click()
  const fourth = page.locator('.panel').nth(3)
  await page.mouse.move(200, 400)
  await page.keyboard.press('Shift')
  await fourth.evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 40))
  await page.waitForTimeout(700)
  await page.reload()
  await expect(fourth).toBeInViewport()
})

test.describe('ohne Netz', () => {
  test.use({ serviceWorkers: 'allow' })
  test('zweiter Start lädt nichts Großes, Comics kommen von selbst und gehen offline', async ({
    page,
    context,
  }) => {
    test.slow()
    const s = await placed()
    await serve(context, s)
    // Das dritte Bild fällt beim ersten Mal aus.
    let broken = true
    const got: string[] = []
    await context.route('**/comics/**', async (r) => {
      got.push(new URL(r.request().url()).pathname)
      if (broken && r.request().url().includes('/3.webp')) return r.abort()
      await r.continue()
    })
    const have = () =>
      page.evaluate(async () => (await (await caches.open('comics')).keys()).length).catch(() => -1)
    await page.goto('/')
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 })
    await expect.poll(() => got.some((u) => u.endsWith('/3.webp')), { timeout: 30000 }).toBe(true)
    await page.waitForTimeout(500)
    expect(await have()).toBeLessThan(6)
    broken = false
    const vorher = await have()
    got.length = 0
    await page.reload()
    await expect.poll(have, { timeout: 30000 }).toBe(6)
    expect(got.length).toBe(6 - vorher)

    got.length = 0
    const big: string[] = []
    page.on('response', async (r) => {
      if (!r.fromServiceWorker() && /\.(js|csv|webp|woff2)/.test(r.url())) big.push(r.url())
    })
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Heute', exact: true })).toBeVisible()
    await page.waitForTimeout(5000)
    expect(got).toEqual([])
    expect(big.filter((u) => !u.endsWith('/sw.js') && !u.includes('workbox'))).toEqual([])

    await context.setOffline(true)
    await page.reload()
    await page.getByRole('button', { name: 'Lesen', exact: true }).click()
    await page.locator('.ccard').click()
    await expect(page.getByText('Alle Folgen sind offline verfügbar.')).toBeVisible({ timeout: 10000 })
    await page.getByRole('button', { name: /别回头/ }).click()
    for (const img of await page.locator('.panel img').all()) {
      await img.scrollIntoViewIfNeeded()
      await expect.poll(() => img.evaluate((e) => (e as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
    }
  })
})
