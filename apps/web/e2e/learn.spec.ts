// Lernkarte: Was man zum Antworten braucht, ist ohne Scrollen zu erreichen
import { expect, test } from '@playwright/test'
import { placed, serve } from './server'

const T = Date.now() - 9 * 864e5
test('nicht gewusst: Gründe sind sofort zu sehen und lassen sich überspringen', async ({
  page,
  context,
}, info) => {
  if (info.project.name !== 'computer') await page.setViewportSize({ width: 375, height: 600 })
  const s = await placed()
  for (const z of ['学习', '朋友', '喜欢', '工作'])
    await s.add('u1', [{ id: z, t: T, k: 'rev', z, g: 3, ms: 900 }], T)
  await serve(context, s)
  await page.goto('/')
  await page.getByRole('button', { name: 'Jetzt lernen' }).click()
  const grund = page.getByRole('group', { name: 'Was hat gefehlt?' }),
    fehler = async () =>
      (await s.list('u1', 0, 99)).flatMap((r) => (r.e.k === 'rev' && r.e.g === 1 ? [r.e.e ?? 'ohne'] : []))
  let n = 0
  for (let i = 0; i < 12 && n < 2; i++) {
    // Die ganze Karte deckt auf, nicht nur der Knopf.
    await page.locator('.lcard').click()
    await page.getByRole('button', { name: /Nochmal/ }).click()
    if (!(await grund.isVisible())) continue
    for (const b of await grund.getByRole('button').all()) await expect(b).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => scrollY)).toBe(0)
    await grund.getByRole('button', { name: n++ ? 'Überspringen' : /Aussprache/ }).click()
    await expect(grund).toBeHidden()
  }
  expect(n).toBe(2)
  await page.getByRole('button', { name: 'Beenden' }).click()
  await expect.poll(fehler).toEqual(expect.arrayContaining(['s', 'ohne']))
})
