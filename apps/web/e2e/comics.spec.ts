// Mitmach-Comics und eingesprochene Sprechblasen
import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { openAt } from './server'

const probe = { v: 'comic', c: 'probe-1', from: { v: 'comics' } },
  breit = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth)

test('beide Wege lesen, leere Blase falsch und richtig ausfüllen', async ({ page }, info) => {
  if (info.project.name === 'handy') await page.setViewportSize({ width: 360, height: 740 })
  const s = await openAt(page, probe),
    panels = page.locator('.panel')
  await expect(panels).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Fertig gelesen' })).toHaveCount(0)
  // Wörter in den Antworten lassen sich nachschlagen, ohne zu antworten.
  await page.locator('.antwort').first().getByRole('button', { name: '看看', exact: true }).click()
  await expect(page.locator('.sheet')).toBeVisible()
  await page.locator('.sheet').getByRole('button', { name: 'Schließen' }).click()
  await expect(panels).toHaveCount(1)
  expect(await breit(page)).toBe(0)
  await page.getByRole('button', { name: 'Antworten: 我想看看。' }).click()
  await expect(panels).toHaveCount(3)
  await expect(page.locator('.leer')).toContainText('Wie heißt du?')
  const feld = page.getByLabel(/Sag es auf Chinesisch/)
  await feld.fill('你叫什么明字')
  await page.getByRole('button', { name: 'Prüfen' }).click()
  await expect(page.getByText('Ein Zeichen passt noch nicht.')).toBeVisible()
  // Der halbe Stand übersteht das Neuladen.
  await page.reload()
  await expect(feld).toHaveValue('你叫什么明字')
  await page.getByRole('button', { name: 'Prüfen' }).click()
  await expect(page.locator('.loesung')).toHaveText('你叫什么名字')
  await expect(page.locator('.loesung mark')).toHaveText('名')
  expect(await breit(page)).toBe(0)
  await page.getByRole('button', { name: 'Weiter', exact: true }).click()
  await expect(page.locator('.leer')).toHaveCount(0)
  await page.getByRole('button', { name: 'Fertig gelesen' }).click()
  await page.getByRole('button', { name: 'Den anderen Weg lesen' }).click()
  await expect(page.locator('.blase').nth(1)).toContainText(/别.*走/)
  await expect(panels).toHaveCount(3)
  await expect(page.getByRole('button', { name: 'Den anderen Weg lesen' })).toHaveCount(0)
  await expect
    .poll(async () => (await s.list('u1', 0, 99)).map((r) => r.e.k).filter((k) => k !== 'done'), {
      timeout: 15000,
    })
    .toEqual(['read'])
})
test('leere Blase: gleich richtig, auch mit anderem Satz', async ({ page }, info) => {
  if (info.project.name === 'handy') await page.setViewportSize({ width: 390, height: 844 })
  await openAt(page, probe)
  await page.getByRole('button', { name: 'Antworten: 我要回家！' }).click()
  await page.getByLabel(/Sag es auf Chinesisch/).fill('你叫什么')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Richtig!')).toBeVisible()
  expect(await breit(page)).toBe(0)
  await page.getByRole('button', { name: 'Weiter', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Fertig gelesen' })).toBeVisible()
})
test('Comic einsprechen, anhören, sichern, löschen und wieder laden', async ({ page }) => {
  await page.addInitScript(() => {
    MediaDevices.prototype.getUserMedia = async () => {
      const c = new AudioContext(),
        o = c.createOscillator(),
        out = c.createMediaStreamDestination()
      o.connect(out)
      o.start()
      return out.stream
    }
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      ;((window as unknown as { gespielt: string[] }).gespielt ??= []).push(this.src)
      return play.call(this)
    }
  })
  const gespielt = () => page.evaluate(() => (window as unknown as { gespielt?: string[] }).gespielt ?? [])
  await openAt(page, { v: 'comics' })
  test.skip(!(await page.evaluate(() => typeof MediaRecorder !== 'undefined')), 'kann nicht aufnehmen')
  await page.getByRole('button', { name: 'Einsprechen' }).click()
  await expect(page.getByText('Blase 1 von 7')).toBeVisible()
  await page.getByRole('button', { name: 'Aufnehmen', exact: true }).click()
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Aufnahme beenden' }).click()
  await page.getByRole('button', { name: 'Anhören', exact: true }).click()
  await expect.poll(async () => (await gespielt()).at(-1) ?? '').toMatch(/^blob:/)
  expect(await breit(page)).toBe(0)
  await page.getByRole('button', { name: 'Zurück' }).first().click()
  await expect(page.getByRole('button', { name: 'Einsprechen, 1 Aufnahme' })).toBeVisible()
  // In der Folge klingt die Blase mit der Aufnahme, ein einzelnes Wort wie bisher.
  await page.getByRole('button', { name: /Dreh dich nicht um/ }).click()
  await page.getByRole('button', { name: 'Ganzen Satz übersetzen: 谁给我发消息？' }).click()
  const vorher = (await gespielt()).length
  await page.getByRole('button', { name: '谁给我发消息？ anhören' }).click()
  await expect.poll(async () => (await gespielt()).slice(vorher).join()).toMatch(/^blob:/)
  await page.locator('.blase').first().getByRole('button', { name: '谁', exact: true }).click()
  await page.getByRole('button', { name: '谁 anhören' }).click()
  await expect.poll(async () => (await gespielt()).at(-1) ?? '').toMatch(/\/audio\//)
  await page.goBack()
  // Sichern, löschen, laden
  await page.getByRole('button', { name: 'Zurück' }).click()
  await page.getByRole('button', { name: 'Heute', exact: true }).click()
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  const box = page.locator('.card').filter({ hasText: 'Eingesprochene Comics' })
  await expect(box).toContainText('1 Aufnahme,')
  const file = page.waitForEvent('download')
  await box.getByRole('button', { name: 'Aufnahmen sichern' }).click()
  const path = await (await file).path()
  expect(JSON.parse(readFileSync(path, 'utf8'))).toMatchObject({ app: 'hanzi-stimmen', list: [{}] })
  await box.getByRole('button', { name: 'Alle löschen' }).click()
  await box.getByRole('button', { name: 'Wirklich alle löschen?' }).click()
  await expect(box).toContainText('Noch keine Aufnahmen')
  await box.locator('input[type=file]').setInputFiles(path)
  await expect(box).toContainText('1 Aufnahmen übernommen')
  await expect(box).toContainText('1 Aufnahme,')
})
