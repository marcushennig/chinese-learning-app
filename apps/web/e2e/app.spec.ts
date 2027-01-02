import { readFileSync } from 'node:fs'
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
    // Kommt eine Antwort des Servers nicht an, sendet die App noch einmal. Der Server erkennt das an der ID.
    for (const e of events) if (!s.got.some((g) => g.id === e.id)) s.got.push(e)
    await r.fulfill({ json: { events: sent ? [] : seed, cursor: 1, more: false, rejected: [] } })
    sent = true
  })
  await page.goto('/')
  return s
}
const T = Date.now() - 86400000
const placed = [{ id: 'd', t: T, k: 'done' }]
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })
/** Am Computer in der Seitenleiste, am Handy über den Tab „Test“ */
async function stats(page: Page) {
  const menu = page.getByRole('navigation', { name: 'Hauptmenü' }),
    here = menu.getByRole('button', { name: 'Statistik', exact: true })
  await expect(menu).toBeVisible()
  if (await here.isVisible()) return here.click()
  await menu.getByRole('button', { name: 'Test', exact: true }).click()
  await page.getByRole('button', { name: /^Statistik/ }).click()
}

test('App und Anmeldung bieten ein erreichbares Lesezeichen-Icon', async ({ page, request }) => {
  for (const path of ['/', '/login.html']) {
    await page.goto(path)
    const icon = page.locator('link[rel="icon"][type="image/png"]')
    await expect(icon).toHaveAttribute('href', /icon-192\.png$/)
    const response = await request.get(new URL((await icon.getAttribute('href'))!, page.url()).href)
    expect(response.ok()).toBeTruthy()
    expect(response.headers()['content-type']).toContain('image/png')
  }
  const fallback = await request.get('/favicon.ico')
  expect(fallback.ok()).toBeTruthy()
  expect((await fallback.body()).subarray(0, 4)).toEqual(Buffer.from([0, 0, 1, 0]))
  const config = await (await request.get('/staticwebapp.config.json')).json()
  for (const route of ['/favicon.ico', '/icon-192.png']) {
    expect(config.routes.find((r: { route: string }) => r.route === route)?.allowedRoles).toContain(
      'anonymous',
    )
  }
})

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
  await expect(page.getByRole('region', { name: 'Tagesziel' })).toContainText('1von 40')
  s.state = 'in'
  await page.reload()
  await expect.poll(() => s.got.filter((e) => e.k === 'rev').length).toBe(1)
})

test('GitHub-Konto meldet sich nach Ablauf wieder bei GitHub an', async ({ page }) => {
  const s = await open(page, placed)
  await page.route('**/.auth/me', (r) =>
    r.fulfill({
      json: {
        clientPrincipal:
          s.state === 'in'
            ? {
                userId: 'g1',
                userDetails: 'octocat',
                identityProvider: 'github',
                userRoles: ['authenticated', 'learner'],
              }
            : null,
      },
    }),
  )
  await page.reload()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('hanzi.account'))).toContain('github')
  s.state = 'out'
  await page.reload()
  await expect(page.locator('a[href^="/.auth/login/"]')).toHaveAttribute('href', /login\/github\?/)
})

test('Anmeldeseite bietet beide Anbieter und erklärt eine fehlende Einladung', async ({ page }) => {
  await page.route('**/.auth/me', (r) =>
    r.fulfill({
      json: {
        clientPrincipal: {
          userId: 'g2',
          userDetails: 'fremd',
          identityProvider: 'github',
          userRoles: ['authenticated'],
        },
      },
    }),
  )
  await page.goto('/login.html')
  await expect(page.getByRole('link', { name: 'Mit Microsoft anmelden' })).toHaveAttribute(
    'href',
    /login\/aad/,
  )
  await expect(page.getByRole('link', { name: 'Mit GitHub anmelden' })).toHaveAttribute(
    'href',
    /login\/github/,
  )
  await expect(page.locator('#uninvited')).toContainText('mit GitHub als „fremd“')
})

test('Grammatik, Lesen und Statistik lassen sich öffnen', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await open(page, placed)
  for (const n of ['Lesen', 'Grammatik', 'Test']) {
    await page.getByRole('button', { name: n, exact: true }).click()
    await expect(heading(page, n)).toBeVisible()
  }
  await stats(page)
  await expect(heading(page, 'Statistik')).toBeVisible()
  await page.getByRole('button', { name: 'Lesen', exact: true }).click()
  await page.getByRole('region', { name: 'Geschichten' }).getByRole('button').first().click()
  await page.getByRole('button', { name: 'Fertig gelesen' }).click()
  await expect(page.getByText('1 Texte gelesen')).toBeVisible()
  expect(errors).toEqual([])
})

test('Erklärung aus Bausteinen erscheint auf Karte und Zeichenseite', async ({ page }) => {
  await open(page, placed)
  await page.getByRole('button', { name: 'Jetzt lernen' }).click()
  await expect(page.locator('.root')).toHaveCount(0)
  await page.getByRole('button', { name: 'Aufdecken' }).click()
  await expect(page.locator('.root').first()).toBeVisible()
  await page.getByRole('button', { name: 'Beenden' }).click()
  await page.getByRole('button', { name: 'Wörter', exact: true }).click()
  await page.getByLabel('Wörterbuch durchsuchen').fill('好')
  await page.locator('.item').filter({ hasText: /^好/ }).first().click()
  await expect(heading(page, 'So ist es aufgebaut')).toBeVisible()
  await page.getByRole('button', { name: /子.*Kind/ }).click()
  await expect(page.getByText('Ein Kind mit großem Kopf und ausgestreckten Armen.')).toBeVisible()
})

test('Karte zeigt drei Beispiele, Wörter darin erklären sich im kleinen Fenster', async ({
  page,
  isMobile,
}) => {
  await open(page, placed)
  await page.getByRole('button', { name: 'Jetzt lernen' }).click()
  await expect(page.locator('.exs')).toHaveCount(0)
  await page.getByRole('button', { name: 'Aufdecken' }).click()
  if (isMobile) {
    await expect(page.locator('.exs li')).toHaveCount(1)
    // tap statt click: Sonst läge danach eine gedachte Maus auf den Wörtern.
    await page.getByRole('button', { name: 'Mehr zu diesem Wort' }).tap()
  }
  await expect(page.locator('.exs li')).toHaveCount(3)
  await expect(page.getByRole('button', { name: /Gut/ })).toBeInViewport({ ratio: 1 })
  const words = page.locator('.exs .tok'),
    tip = page.getByRole('tooltip')
  await expect(tip).toHaveCount(0)
  if (isMobile) await words.first().tap()
  else await words.first().hover()
  await expect(tip).toBeVisible()
  await expect(tip).toContainText((await words.first().locator('[data-c]').allInnerTexts()).join(''))
  await expect(tip).toContainText(/[a-zäöü]{2,}/)
  const b = (await tip.boundingBox())!,
    v = page.viewportSize()!
  expect(b.x >= 0 && b.y >= 0 && b.x + b.width <= v.width && b.y + b.height <= v.height).toBe(true)
  if (isMobile) await words.first().tap()
  else await page.mouse.move(2, 2)
  await expect(tip).toHaveCount(0)
})

test('lange Beispiele passen sich der Kartenbreite an', async ({ page }) => {
  const dict = JSON.parse(readFileSync('src/data/dict.json', 'utf8')) as { words: [string, ...unknown[]][] }
  const word = '甲乙丙丁戊己庚辛'
  const unaligned = '壬癸天地玄黃宇宙'
  const sentence = `我们今天一起学习中文，明天一起去学校。${word}，${unaligned}。ABCDEFGHIJKLMNOPQRSTUVWXYZABCDEFGHIJKLMNOPQRSTUVWXYZ`
  const csv = `${sentence}\tEinsehrlangeszusammengesetztesdeutscheswortohneumbrüche\n\n${dict.words
    .map(([z]) => `${z}\t0`)
    .join('\n')}`
  await page.route('**/examples.csv', (route) => route.fulfill({ contentType: 'text/plain', body: csv }))
  await open(page, [
    ...placed,
    {
      id: 'long-word',
      t: T + 1,
      k: 'know',
      z: word,
      py: 'chuāng chuāng ā chuāng chuāng chuāng chuāng chuāng',
    },
    { id: 'unaligned', t: T + 2, k: 'know', z: unaligned, py: 'chuāng'.repeat(12) },
  ])
  await page.getByRole('button', { name: 'Jetzt lernen' }).click()
  await page.getByRole('button', { name: 'Aufdecken' }).click()
  await page.setViewportSize({ width: 320, height: 900 })
  await page.getByRole('button', { name: 'Mehr zu diesem Wort' }).click()
  const example = page.locator('.exs li').last()
  await expect(example).toContainText('ABCDEFGHIJKLMNOPQRSTUVWXYZ')
  await expect(example.locator('.tok').filter({ hasText: '甲乙' })).toBeVisible()
  await expect(example.locator('.nb.long')).toContainText(unaligned)
  for (const [width, zoom] of [
    [320, 1],
    [375, 1],
    [768, 1],
    [1280, 1],
    [768, 1.5],
  ] as const) {
    await page.setViewportSize({ width, height: 900 })
    await page.evaluate((value) => {
      document.body.style.zoom = String(value)
    }, zoom)
    const sizes = await example.evaluate((el) => {
      const card = el.closest('.card')!.getBoundingClientRect()
      return {
        cardWidth: card.width,
        exampleWidth: el.getBoundingClientRect().width,
        exampleOverflow: el.scrollWidth - el.clientWidth,
        pageOverflow: document.documentElement.scrollWidth - innerWidth,
        lines: new Set([...el.querySelectorAll('.tok')].map((e) => Math.round(e.getBoundingClientRect().top)))
          .size,
      }
    })
    const label = `${width}px, ${zoom * 100}%`
    expect(sizes.exampleWidth, `${label}: example exceeds card`).toBeLessThanOrEqual(sizes.cardWidth)
    expect(sizes.exampleOverflow, `${label}: example overflows`).toBeLessThanOrEqual(1)
    expect(sizes.pageOverflow, `${label}: page overflows`).toBeLessThanOrEqual(1)
    if (width === 320) expect(sizes.lines).toBeGreaterThan(1)
  }
  await page.evaluate(() => {
    document.body.style.zoom = ''
  })
  const pieces = example.locator('.nb').filter({ has: page.locator('.tok.on') })
  const second = example.locator('.tok').filter({ hasText: '丙丁' })
  await second.click()
  await expect(page.getByRole('tooltip')).toContainText(word)
  await expect(pieces).toHaveCount(4)
  expect((await pieces.locator('rt').allTextContents()).join('')).toBe(
    'chuāngchuāng’āchuāngchuāngchuāngchuāngchuāng',
  )
  await expect(pieces.last()).toContainText('，')
})

test('Kurve zeigt Schrift in normaler Größe und schneidet nichts ab', async ({ page }) => {
  await open(page, [...placed, { id: 'r', t: Date.now() - 60000, k: 'rev', z: '树', g: 3, ms: 900 }])
  await page.getByRole('button', { name: 'Wörter', exact: true }).click()
  await page.getByLabel('Wörterbuch durchsuchen').fill('树')
  await page.locator('.item').filter({ hasText: /^树/ }).first().click()
  const svg = page.locator('svg.ch')
  await expect(svg).toBeVisible()
  const bad = await svg.evaluate((el) => {
    const o = el.getBoundingClientRect(),
      t = [...el.querySelectorAll('text')].map((x) => ({ s: x.textContent, b: x.getBoundingClientRect() })),
      out = t.filter(({ b }) => b.left < o.left - 1 || b.right > o.right + 1 || b.top < o.top - 1 || b.bottom > o.bottom + 1 || b.height > 22) // prettier-ignore
    const hit = t.filter(
      (x, i) =>
      t.some((y, k) => k > i && x.b.left < y.b.right && y.b.left < x.b.right && x.b.top < y.b.bottom - 3 && y.b.top < x.b.bottom - 3), // prettier-ignore
    )
    return [...out, ...hit].map((x) => x.s)
  })
  expect(bad).toEqual([])
})

test('jede Ansicht passt in die Breite, Menü am Computer links und am Handy unten', async ({
  page,
  isMobile,
}) => {
  await open(page, placed)
  const menu = page.getByRole('navigation', { name: 'Hauptmenü' })
  for (const name of ['Lesen', 'Wörter', 'Grammatik', 'Test', 'Heute']) {
    await menu.getByRole('button', { name, exact: true }).click()
    await expect(page.locator('main')).toBeVisible()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      name,
    ).toBeLessThanOrEqual(0)
  }
  const b = (await menu.boundingBox())!,
    v = page.viewportSize()!
  if (isMobile) expect(b.y + b.height).toBeCloseTo(v.height, 0)
  else expect([b.x, b.width < 300, b.height]).toEqual([0, true, v.height])
})

test('Wörter lassen sich nach HSK-Stufe durchsehen', async ({ page }) => {
  await open(page, placed)
  await page.getByRole('button', { name: 'Wörter', exact: true }).click()
  await page.getByRole('button', { name: 'HSK 3', exact: true }).click()
  await expect(page.getByText('487 Wörter')).toBeVisible()
  await expect(page.locator('.item')).toHaveCount(60)
  await page.getByRole('button', { name: 'Mehr anzeigen' }).click()
  await expect(page.locator('.item')).toHaveCount(120)
  await page.locator('.item').nth(3).click()
  await page.getByRole('button', { name: 'Zurück' }).click()
  await expect(page.locator('.item')).toHaveCount(120)
})

test('Wortsuche geht mitten in der Lerneinheit und lässt die Karte stehen', async ({ page, isMobile }) => {
  const s = await open(page, placed)
  await page.getByRole('button', { name: 'Jetzt lernen' }).click()
  const word = page.locator('.big'),
    first = await word.innerText(),
    dlg = page.getByRole('dialog', { name: 'Wortsuche' })
  await page.getByRole('button', { name: 'Aufdecken' }).click()
  await page.getByRole('button', { name: 'Wort suchen' }).click()
  await expect(dlg.getByLabel('Wort suchen')).toBeFocused()
  // nicht im HSK-Wortschatz
  await dlg.getByLabel('Wort suchen').fill('Schnabeltier')
  await dlg.getByRole('button', { name: /鸭嘴兽/ }).click()
  await page.keyboard.press('3') // bewertet nicht die Karte darunter
  await expect(dlg.getByRole('button', { name: 'Mehr', exact: true })).toHaveCount(0)
  await dlg.getByRole('button', { name: 'Lernen', exact: true }).click()
  await expect(dlg.getByRole('button', { name: 'Wird gelernt' })).toBeDisabled()
  if (isMobile) await page.goBack()
  else await page.keyboard.press('Escape')
  await expect(dlg).toHaveCount(0)
  await expect(word).toHaveText(first)
  await expect(page.getByRole('button', { name: /Gut/ })).toBeVisible()
  await expect
    .poll(() => s.got.filter((e) => e.k === 'add'), { timeout: 12000 })
    .toMatchObject([{ z: '鸭嘴兽', de: 'Schnabeltier' }])
  expect(s.got.filter((e) => e.k === 'rev')).toEqual([])
})

test('Wortsuche ist in jeder Ansicht da und führt zur Wortseite und zurück', async ({ page, isMobile }) => {
  await open(page, placed)
  const menu = page.getByRole('navigation', { name: 'Hauptmenü' }),
    dlg = page.getByRole('dialog', { name: 'Wortsuche' })
  for (const name of ['Heute', 'Lesen', 'Grammatik', 'Test']) {
    await menu.getByRole('button', { name, exact: true }).click()
    if (isMobile) await page.getByRole('button', { name: 'Wort suchen' }).click()
    else await page.keyboard.press('/')
    await expect(dlg).toBeVisible()
    await dlg.getByRole('button', { name: 'Suche schließen' }).click()
    await expect(dlg).toHaveCount(0)
  }
  await page.keyboard.press('Control+k')
  await dlg.getByLabel('Wort suchen').fill('yinhang')
  await dlg.getByRole('button', { name: /银行/ }).first().click()
  await dlg.getByRole('button', { name: 'Mehr', exact: true }).click()
  await expect(heading(page, '银行')).toBeVisible()
  await expect(dlg).toHaveCount(0)
  await page.getByRole('button', { name: 'Zurück' }).click()
  await expect(heading(page, 'Test')).toBeVisible()
})

test('Profilbild: Tier oder eigenes Foto, bleibt nach dem Neuladen', async ({ page }) => {
  const s = await open(page, placed)
  const pics = () =>
    s.got
      .filter((e) => e.k === 'set')
      .map((e) => (e.v as { ava: string }).ava.slice(0, 22))
      .sort()
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await page.getByRole('button', { name: 'Panda' }).click()
  await expect(page.getByRole('button', { name: 'Panda' })).toHaveAttribute('aria-pressed', 'true')
  // großes Foto mit viel Rauschen: der ungünstigste Fall für die Dateigröße
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 900
    c.height = 1200
    const g = c.getContext('2d')!,
      d = g.createImageData(900, 1200)
    for (let i = 0; i < d.data.length; i++) d.data[i] = i % 4 === 3 ? 255 : Math.random() * 255
    g.putImageData(d, 0, 0)
    return c.toDataURL('image/png').split(',')[1]
  })
  await page
    .getByLabel('Foto wählen')
    .setInputFiles({ name: 'ich.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  await page.getByLabel('Vergrößern').fill('2')
  await page.getByRole('button', { name: 'Übernehmen' }).click()
  const pic = page.locator('.avabig img')
  await expect(pic).toBeVisible()
  const src = (await pic.getAttribute('src'))!
  expect(src.length).toBeLessThanOrEqual(24000)
  await expect.poll(pics, { timeout: 12000 }).toEqual(['data:image/jpeg;base64', '🐼'])
  await page.reload() // bleibt in den Einstellungen
  await expect(pic).toHaveAttribute('src', src)
  // keine Bilddatei
  await page
    .getByLabel('Foto wählen')
    .setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('x') })
  await expect(page.getByRole('alert')).toContainText('lässt sich nicht öffnen')
  await page.getByRole('button', { name: 'Bild entfernen' }).click()
  await expect(pic).toHaveCount(0)
})

test('Rangliste: erst nach Zustimmung, vergleicht mit anderen, Abmelden löscht', async ({ page }) => {
  await open(page, placed)
  const got: { me: { name: string } | null; list: boolean }[] = []
  await page.route('**/api/rank', async (r) => {
    const b = r.request().postDataJSON()
    got.push(b)
    const list = b.me
      ? [
          { ...b.me, me: true },
          { ...b.me, name: 'Lena', ava: '🦊', n: 50, chars: 0 },
        ]
      : []
    await r.fulfill({ json: { list } })
  })
  await stats(page)
  await expect(heading(page, 'Rangliste')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mitmachen' })).toBeDisabled()
  expect(got).toEqual([])
  await page.getByLabel('Dein Name in der Rangliste').fill('Anna')
  await page.getByRole('button', { name: 'Mitmachen' }).click()
  const rows = page.locator('.rank li')
  await expect(rows).toHaveText([/1\..*Lena.*50/, /2\..*Anna \(du\).*0/])
  expect(JSON.stringify(got)).not.toContain('test@example.com')
  await page.getByRole('button', { name: 'Zeichen', exact: true }).click()
  await expect(rows).toHaveText([/1\..*Anna/, /1\..*Lena/])
  await page.getByRole('button', { name: 'Nicht mehr mitmachen' }).click()
  await expect(page.getByRole('button', { name: 'Mitmachen' })).toBeVisible()
  await expect.poll(() => got.at(-1)?.me).toBeNull()
})

// Eingestuft, alles aus HSK 1 bis 3 sitzt: genug Stoff für alle Übungen
const chars = Object.keys(JSON.parse(readFileSync('src/data/audio.json', 'utf8')).c as Record<string, string>)
const knows = [
  ...chars.map((z, i) => ({ id: `p${i}`, t: T - 9e6 + i, k: 'place', z, v: 2 })),
  { id: 'd', t: T, k: 'done' },
]

test('Töne hören: Aufnahme wird geladen, Antwort gezählt', async ({ page }) => {
  const s = await open(page, knows)
  const file = page.waitForRequest((r) => /\/audio\/syl\/\w+\.mp3$/.test(r.url()))
  await page.getByRole('button', { name: 'Töne hören' }).click()
  const r = await file
  // Safari unter Linux meldet für Töne keinen Status, deshalb die Datei selbst abrufen
  expect((await page.request.get(r.url())).status()).toBe(200)
  await expect(heading(page, 'Welchen Ton hörst du?')).toBeVisible()
  const tone = /(\d)\.mp3$/.exec(r.url())![1]
  await page.getByRole('button', { name: new RegExp(`${tone}\\. Ton`) }).click()
  await expect(heading(page, 'Richtig')).toBeVisible()
  await expect(page.getByText('nicht erreichbar')).toHaveCount(0)
  await page.getByRole('button', { name: 'Weiter', exact: true }).click()
  await expect(page.getByText('2 / 10')).toBeVisible()
  await page.getByRole('button', { name: 'Beenden' }).click()
  await expect.poll(() => s.got.filter((e) => e.k === 'ear')).toMatchObject([{ m: 'tone' }])
  await stats(page)
  await expect(page.getByText('1 von 1')).toBeVisible()
})

test('Auf Chinesisch sagen und ähnliche Zeichen', async ({ page }) => {
  const s = await open(page, knows)
  await page.getByRole('button', { name: 'Auf Chinesisch sagen' }).click()
  await expect(page.getByText('Wie heißt das auf Chinesisch?')).toBeVisible()
  await expect(page.locator('main [lang=zh-CN]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Aufdecken' }).click()
  await expect(page.locator('main [lang=zh-CN]')).toHaveCount(1)
  await page.getByRole('button', { name: /Gewusst$/ }).click()
  await expect(page.getByText('2 / 10')).toBeVisible()
  await page.getByRole('button', { name: 'Beenden' }).click()
  await page.getByRole('button', { name: 'Ähnliche Zeichen' }).click()
  await expect(heading(page, 'Welches Zeichen passt?')).toBeVisible()
  await page.keyboard.press('1')
  await expect(page.getByRole('status')).toHaveText(/Richtig|ist richtig, nicht/)
  await page.getByRole('button', { name: 'Weiter', exact: true }).click()
  await page.getByRole('button', { name: 'Beenden' }).click()
  await expect
    .poll(() =>
      s.got
        .map((e) => e.k)
        .filter((k) => /say|ear/.test(k))
        .sort(),
    )
    .toEqual(['ear', 'say'])
})

test('Schreiben: vormachen und selbst nachzeichnen', async ({ page }) => {
  await open(page, placed)
  await page.getByRole('button', { name: 'Wörter', exact: true }).click()
  await page.getByLabel('Wörterbuch durchsuchen').fill('十')
  await page.locator('.item').filter({ hasText: /^十/ }).first().click()
  const pad = page.getByRole('img', { name: 'Strichfolge von 十, 2 Striche' })
  await page.getByRole('button', { name: 'Vormachen' }).click()
  await expect(pad.locator('.done')).toHaveCount(2)
  await page.getByRole('button', { name: 'Selbst schreiben' }).click()
  // WebKit scrollt bei SVG-Elementen an die falsche Stelle, beim Kasten darum herum stimmt es.
  await page.locator('.writebox').evaluate((e) => e.scrollIntoView({ block: 'center' }))
  const b = (await pad.boundingBox())!
  expect(b.y).toBeGreaterThan(0)
  const draw = async (x1: number, y1: number, x2: number, y2: number) => {
    await page.mouse.move(b.x + b.width * x1, b.y + b.height * y1)
    await page.mouse.down()
    await page.mouse.move(b.x + b.width * x2, b.y + b.height * y2, { steps: 8 })
    await page.mouse.up()
  }
  await draw(0.9, 0.45, 0.1, 0.45) // falsche Richtung
  await expect(page.getByText('Achte auf Anfang und Richtung')).toBeVisible()
  await draw(0.1, 0.47, 0.9, 0.42)
  await expect(page.getByText('Zeichne Strich 2 von 2')).toBeVisible()
  await draw(0.5, 0.08, 0.5, 0.95)
  await expect(page.getByText('alle Striche stimmen')).toBeVisible()
})

test('Themen: alle neuen Wörter auf einmal vormerken', async ({ page }) => {
  const s = await open(page, placed)
  await page.getByRole('button', { name: 'Wörter', exact: true }).click()
  await page.getByRole('button', { name: 'Beim Arzt' }).click()
  await expect(page.getByRole('button', { name: /头疼/ })).toBeVisible()
  await page.getByRole('button', { name: 'Alle neuen lernen' }).click()
  await expect(page.getByText(/, 0 davon neu/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Alle neuen lernen' })).toHaveCount(0)
  await expect.poll(() => s.got.filter((e) => e.k === 'add').length, { timeout: 12000 }).toBeGreaterThan(20)
})

test('Fehler melden, Tagesziel und Erinnerung', async ({ page }) => {
  await open(page, placed)
  await page.getByRole('button', { name: 'Grammatik', exact: true }).click()
  await page.locator('.item.les, .topics button').first().click()
  if (await page.locator('.item.les').count()) await page.locator('.item.les').first().click()
  await page.getByRole('button', { name: 'Fehler melden' }).click()
  await page.getByLabel('Was stimmt nicht?').fill('Ton falsch')
  await page.getByRole('button', { name: 'Melden', exact: true }).click()
  await expect(page.getByText('Gemeldet.')).toBeVisible()
  await page.getByRole('button', { name: 'Heute', exact: true }).click()
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await expect(page.getByText('Ton falsch')).toBeVisible()
  await page.getByRole('button', { name: /erledigt$/ }).click()
  await expect(heading(page, 'Gemeldete Fehler')).toHaveCount(0)
  const got = page.waitForEvent('download')
  await page.getByLabel('Uhrzeit der Erinnerung').fill('07:30')
  await page.getByRole('button', { name: 'In den Kalender' }).click()
  const text = readFileSync(await (await got).path(), 'utf8')
  expect(text).toContain('T073000')
})

test('eigene Aussprache aufnehmen', async ({ page }) => {
  // Ein Ton aus dem Rechner statt eines Mikrofons
  await page.addInitScript(() => {
    MediaDevices.prototype.getUserMedia = async () => {
      const c = new AudioContext(),
        o = c.createOscillator(),
        out = c.createMediaStreamDestination()
      o.connect(out)
      o.start()
      return out.stream
    }
  })
  await open(page, placed)
  const can = await page.evaluate(() => typeof MediaRecorder !== 'undefined')
  test.skip(!can, 'Safari unter Linux kann nicht aufnehmen, dort fehlt der Knopf')
  await page.getByRole('button', { name: 'Wörter', exact: true }).click()
  await page.getByLabel('Wörterbuch durchsuchen').fill('银行')
  await page.locator('.item').filter({ hasText: /^银行/ }).first().click()
  await page.getByRole('button', { name: 'Mich aufnehmen' }).click()
  await page.waitForTimeout(400)
  await page.getByRole('button', { name: 'Aufnahme beenden' }).click()
  await page.getByRole('button', { name: 'Meine Aufnahme' }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('Version steht in den Einstellungen, eine neue wird angeboten', async ({ page }) => {
  await open(page, placed)
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  const mine = JSON.parse(readFileSync('dist/version.json', 'utf8')).version as string
  await expect(page.getByText(`Version ${mine}`)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Jetzt aktualisieren' })).toHaveCount(0)
  await page.route('**/version.json', (r) =>
    r.fulfill({ json: { version: '99.0.1', commit: 'abc1234', date: '2027-01-01' } }),
  )
  await page.reload()
  await expect(page.getByText('Version 99.0.1 ist da.')).toBeVisible()
  const again = page.waitForEvent('load')
  await page.getByRole('button', { name: 'Jetzt aktualisieren' }).click()
  await again
  await expect(page.getByText(`Version ${mine}`)).toBeVisible()
})

test('Comic: Wort und Satz antippen, zu Ende lesen', async ({ page }) => {
  const s = await open(page, placed)
  await page.getByRole('button', { name: 'Lesen', exact: true }).click()
  await page.getByRole('button', { name: /Das Geheimnis der dicken Katze/ }).click()
  await expect(page.getByRole('button', { name: /Der Schlüssel der Katze/ })).toBeDisabled()
  await page.getByRole('button', { name: /Dreh dich nicht um/ }).click()
  await expect(page.getByRole('navigation')).toHaveCount(0)
  const last = page.locator('.blase').last(),
    sheet = page.locator('.sheet')
  await last.getByRole('button', { name: '回头', exact: true }).click()
  // hier gilt die Bedeutung aus der Folge, nicht die aus dem Wörterbuch
  await expect(sheet).toContainText('sich umdrehen')
  await sheet.getByRole('button', { name: 'Lernen' }).click()
  await expect(sheet.getByRole('button', { name: 'Wird gelernt' })).toBeDisabled()
  await last.getByRole('button', { name: /Ganzen Satz übersetzen/ }).click()
  await expect(sheet).toContainText('Ich hab doch gesagt: Dreh dich nicht um!')
  await expect(sheet).toContainText('Wǒ shuō le, bié huítóu!')
  // Die Karte liegt über den Blasen und verdeckt die angetippte nicht.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const k = document.querySelector('.sheet')!.getBoundingClientRect(),
          b = [...document.querySelectorAll('.blase')].at(-1)!.getBoundingClientRect(),
          top = document.elementFromPoint(k.left + k.width / 2, k.top + 8)
        return !!top?.closest('.sheet') && (b.bottom <= k.top || b.right <= k.left)
      }),
    )
    .toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  await sheet.getByRole('button', { name: 'Schließen' }).click()
  await page.getByRole('button', { name: 'Fertig gelesen' }).click()
  await expect(page.getByText('Noch 5 Wiederholungen')).toBeVisible()
  await page.getByRole('button', { name: 'Zurück' }).click()
  await expect(page.getByRole('button', { name: /Der Schlüssel der Katze/ })).toContainText(
    'Noch 5 Wiederholungen',
  )
  await page.reload() // gleicht sofort ab
  await expect
    .poll(() => s.got.filter((e) => e.k === 'add' || e.k === 'read').sort((x, y) => x.k.localeCompare(y.k)))
    .toMatchObject([
      { k: 'add', z: '回头', s: '我说了，别回头！' },
      { k: 'read', x: 'comic:dicke-katze-1' },
    ])
})

test('Comic: freigeschaltete Folge ohne Bilder bleibt zu, Leser behält seine Bedeutungen', async ({
  page,
}) => {
  await open(page, [
    ...placed,
    { id: 'c1', t: T + 1, k: 'read', x: 'comic:dicke-katze-1', kn: 1, n: 20 },
    ...[1, 2, 3, 4, 5].map((i) => ({ id: `r${i}`, t: T + 1 + i, k: 'rev', z: '我', g: 3, ms: 900 })),
    { id: 't1', t: T + 9, k: 'text', x: 't1', title: '回头', body: '你别回头。', src: 'own' },
  ])
  await page.getByRole('button', { name: 'Lesen', exact: true }).click()
  await page.getByRole('button', { name: /Das Geheimnis der dicken Katze/ }).click()
  const zwei = page.getByRole('button', { name: /Der Schlüssel der Katze/ })
  await expect(zwei).toContainText('Kommt bald')
  await expect(zwei).toBeDisabled()
  await page.getByRole('button', { name: 'Zurück' }).click()
  await page.getByRole('button', { name: /Eingefügt/ }).click()
  await page.locator('.read .w').filter({ hasText: '回头' }).click()
  await expect(page.locator('.sheet')).toContainText('wenden, umlenken')
})
