// Lerneinheit bis zum Abschluss
import { expect, test } from '@playwright/test'
import { placed, serve } from './server'

test('Abschluss zeigt Ergebnis, Serie und was wiederkommt', async ({ page }, info) => {
  if (info.project.name !== 'computer') await page.setViewportSize({ width: 360, height: 700 })
  const s = await placed(),
    now = Date.now()
  // Kurz vor dem Ende: keine Karte mehr übrig, ein Wort kam zweimal.
  await s.add('u1', [{ id: 'r', t: now, k: 'rev', z: '我', g: 3, ms: 900 }], now)
  await s.putSpot('u1', {
    rev: 1,
    v: {
      n: 1,
      dev: 'x',
      at: now,
      view: { v: 'learn' },
      prev: { v: 'home' },
      page: null,
      box: {
        key: 'learn',
        id: 'b',
        t0: now,
        fix: { plan: { cards: [], says: [], sents: [], g: null, gnew: false } },
        vals: { pairs: ['', []], again: ['', ['朋友']], ok: ['', { n: 4, r: 3 }] },
      },
    },
  })
  await serve(page.context(), s)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Geschafft' })).toBeVisible()
  await expect(page.getByText('75 %')).toBeVisible()
  await expect(page.getByText('Heute 1 von 40 Antworten.')).toBeVisible()
  await expect(page.locator('.wieder li')).toHaveText(/朋友/)
  await expect(page.getByRole('button', { name: 'Fertig' })).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  await page.getByRole('button', { name: 'Fertig' }).click()
  await expect(page.getByRole('heading', { name: 'Heute', exact: true })).toBeVisible()
})
