import { expect, test } from '@playwright/test'
import { placed, serve } from './server'

test('Chat-Geschichte: Nachricht für Nachricht bis zum Ende', async ({ page, context }, info) => {
  if (info.project.name === 'handy') await page.setViewportSize({ width: 360, height: 740 })
  const s = await placed(),
    breit = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    msg = page.locator('.msg'),
    sheet = page.locator('.sheet')
  await serve(context, s)
  await page.goto('/')
  await page.getByRole('button', { name: 'Lesen', exact: true }).click()
  await page.getByRole('button', { name: /Chat-Geschichten/ }).click()
  expect(await breit()).toBe(0)
  await page.getByRole('button', { name: /Wo ist mein Buch/ }).click()
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await expect(msg).toHaveCount(1)
  const weiter = page.getByRole('button', { name: 'Nächste Nachricht' })
  await weiter.click()
  await expect(page.getByText('schreibt …')).toBeVisible()
  await expect(msg).toHaveCount(2)
  await msg.nth(1).locator('.w').filter({ hasText: '在' }).click()
  await expect(sheet).toContainText('zài')
  await msg
    .nth(0)
    .getByRole('button', { name: /Nachricht übersetzen/ })
    .click()
  await expect(sheet).toContainText('Xiaomei, wo bist du?')
  await expect(sheet).toContainText('Xiǎoměi, nǐ zài nǎr?')
  await sheet.getByRole('button', { name: 'Schließen' }).click()
  await page.setViewportSize({ width: info.project.name === 'handy' ? 390 : 1280, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await weiter.click()
  await weiter.click()
  // Ohne Bewegung erscheint die Nachricht sofort.
  await expect(msg).toHaveCount(4, { timeout: 300 })
  await page.reload()
  await expect(msg).toHaveCount(4)
  while (await weiter.isVisible()) await weiter.click()
  expect(await breit()).toBe(0)
  await page.getByRole('button', { name: 'Fertig gelesen' }).click()
  await page.getByRole('button', { name: 'Zurück' }).click()
  await expect(page.getByRole('button', { name: /Wo ist mein Buch/ })).toContainText('gelesen')
  await expect
    .poll(async () => (await s.list('u1', 0, 99)).map((r) => 'x' in r.e && r.e.x), { timeout: 15000 })
    .toContain('chat:wo-ist-mein-buch')
})
