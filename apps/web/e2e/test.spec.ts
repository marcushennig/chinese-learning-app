// Probetest: eigener Tab, Ablauf, Abbruch, Ergebnis
import { expect, test, type Page } from '@playwright/test'
import { openAt, placed, serve } from './server'

const breit = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
/** Das Chrome der Tests hat keine chinesische Stimme. */
const stimme = (p: Page) =>
  p.addInitScript(() => {
    if (!('speechSynthesis' in window))
      Object.assign(window, { speechSynthesis: { cancel() {}, addEventListener() {} } })
    speechSynthesis.getVoices = () => [{ lang: 'zh-CN', name: 'Test' } as SpeechSynthesisVoice]
    speechSynthesis.speak = () => {}
  })
const tab = (p: Page) => p.getByRole('button', { name: 'Test', exact: true }).click()
async function antworte(p: Page, n: number) {
  for (let i = 0; i < n; i++) {
    await expect(p.getByText(new RegExp(`^${i + 1}/`))).toBeVisible()
    if (await p.getByLabel(/Gesucht/).isVisible())
      await p.getByRole('button', { name: 'Weiß ich nicht' }).click()
    else {
      await p.getByRole('radio').first().click()
      await p.getByRole('button', { name: /^(Weiter|Test beenden)$/ }).click()
    }
  }
}

test('Kurztest durchspielen, Ergebnis bleibt nach dem Neuladen', async ({ page, context }, info) => {
  if (info.project.name === 'handy') await page.setViewportSize({ width: 360, height: 740 })
  const s = await placed()
  await stimme(page)
  await serve(context, s)
  await page.goto('/')
  await tab(page)
  await expect(page.getByText('kein offizielles HSK-Ergebnis').first()).toBeVisible()
  await expect(page.getByText('10 Aufgaben Hören, 10 Lesen')).toBeVisible()
  expect(await breit(page)).toBe(0)
  await page.getByRole('button', { name: 'Test starten' }).click()
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Wort suchen' })).toHaveCount(0)
  await page.keyboard.press('/')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // Höchstens zweimal anhören
  await page.getByRole('button', { name: 'Anhören' }).click()
  await page.getByRole('button', { name: 'Noch einmal anhören' }).click()
  await expect(page.getByRole('button', { name: 'Zweimal gehört' })).toBeDisabled()
  expect(await breit(page)).toBe(0)
  await page.getByRole('radio').nth(1).click()
  const antworten = await page.getByRole('radio').allInnerTexts()
  // Weitermachen nach dem Neuladen: dieselbe Aufgabe, dieselbe Auswahl
  await page.reload()
  await expect(page.getByRole('button', { name: 'Zweimal gehört' })).toBeDisabled()
  expect(await page.getByRole('radio').allInnerTexts()).toEqual(antworten)
  await expect(page.getByRole('radio').nth(1)).toBeChecked()
  await antworte(page, 20)
  await expect(page.getByRole('heading', { name: 'HSK 1, Kurztest' })).toBeVisible()
  await page.getByRole('button', { name: 'Alle Aufgaben ansehen' }).click()
  await expect(page.locator('.loesungen li')).toHaveCount(20)
  expect(await breit(page)).toBe(0)
  const lernen = page.locator('.loesungen').getByRole('button', { name: / lernen$/ })
  if (await lernen.count()) {
    await lernen.first().click()
    await expect(page.getByRole('button', { name: / wird gelernt$/ }).first()).toBeDisabled()
  }
  await expect.poll(async () => (await s.list('u1', 0, 99)).filter((r) => r.e.k === 'test').length).toBe(1)
  expect((await s.list('u1', 0, 99)).filter((r) => r.e.k === 'rev')).toEqual([])
  await page.reload()
  await expect(page.getByRole('heading', { name: 'HSK 1, Kurztest' })).toBeVisible()
  await page.getByRole('button', { name: 'Alle Aufgaben ansehen' }).click()
  await expect(page.locator('.loesungen li')).toHaveCount(20)
  // Der Test zählt nicht als Lerntag.
  await page.getByRole('button', { name: 'Heute', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Tagesziel' })).toContainText('0von 40')
})

test('abbrechen nur mit Rückfrage, auch über „Zurück“, nichts wird gespeichert', async ({
  page,
  context,
}) => {
  const s = await placed()
  await stimme(page)
  await serve(context, s)
  await page.goto('/')
  await tab(page)
  await page.getByRole('button', { name: 'Test starten' }).click()
  await antworte(page, 2)
  const frage = page.getByRole('alertdialog', { name: 'Test abbrechen?' })
  for (let i = 0; i < 2; i++) {
    await page.goBack()
    await expect(frage).toBeVisible()
    await frage.getByRole('button', { name: 'Weitermachen' }).click()
    await expect(page.getByText('3/20')).toBeVisible()
  }
  await page.getByRole('button', { name: 'Test abbrechen' }).click()
  await frage.getByRole('button', { name: 'Abbrechen' }).click()
  await expect(page.getByRole('heading', { name: 'Teste deinen Stand' })).toBeVisible()
  await expect(page.getByText('Angefangener Test')).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Teste deinen Stand' })).toBeVisible()
  expect((await s.list('u1', 0, 99)).filter((r) => r.e.k === 'test')).toEqual([])
})

test('voller Umfang mit Tippen und Uhr', async ({ page }) => {
  test.slow()
  await stimme(page)
  const s = await openAt(page, { v: 'tests' })
  await page.getByRole('button', { name: 'HSK 2', exact: true }).click()
  await page.getByRole('button', { name: 'Voller Umfang' }).click()
  await expect(page.getByText('25 Aufgaben Hören, 25 Lesen, 10 Schreiben')).toBeVisible()
  await page.getByRole('button', { name: 'Test starten' }).click()
  await page.getByRole('button', { name: /^noch / }).click()
  await expect(page.getByRole('button', { name: 'Zeit anzeigen' })).toBeVisible()
  await antworte(page, 60)
  await expect(page.getByRole('heading', { name: 'HSK 2, voller Umfang' })).toBeVisible()
  await expect(page.getByText('Schreiben').first()).toBeVisible()
  await expect.poll(async () => (await s.list('u1', 0, 99)).filter((r) => r.e.k === 'test').length).toBe(1)
})

test('ohne chinesische Stimme nur Lesen, Statistik führt zurück', async ({ page, isMobile }) => {
  await page.addInitScript(() => {
    speechSynthesis.getVoices = () => [{ lang: 'de-DE', name: 'Test' } as SpeechSynthesisVoice]
  })
  await openAt(page, { v: 'tests' })
  await expect(page.getByText('fehlt eine chinesische Stimme')).toBeVisible()
  await page.getByRole('button', { name: /^Statistik.*HSK/ }).click()
  await expect(page.getByRole('heading', { name: 'Statistik', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Zurück' }).click()
  await expect(page.getByRole('heading', { name: 'Test', exact: true })).toBeVisible()
  const menu = page.getByRole('navigation', { name: 'Hauptmenü' })
  await expect(menu.getByRole('button', { name: 'Statistik' })).toBeVisible({ visible: !isMobile })
  await page.getByRole('button', { name: 'Test starten' }).click()
  await expect(page.getByText('1/10')).toBeVisible()
  await expect(page.getByText(/Lesen 1 von 10/)).toBeVisible()
})
