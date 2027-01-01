import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { oldPhotos } from '../../../api/src/events.js'
import audio from '../data/audio.json'
import {
  catchUp,
  DAY,
  dayOf,
  defaults,
  makeDict,
  queue,
  replay,
  says,
  sessionCap,
  streak,
  type Ev,
} from './core'
import { parseExamples } from './examples-data'
import { quizzes } from './pairs'
import { calendar } from '../services/reminder'
import { recording, TONES } from '../services/speech'
import { even, fits, PACKS, packOf, type Glyph, type P } from './strokes'
import { parseLex } from './text'
import { TOPICS_W } from '../content/topics'

const d = makeDict(JSON.parse(readFileSync('src/data/dict.json', 'utf8')))
const T0 = Date.UTC(2026, 11, 28, 4)
let n = 0
const ev = (e: { k: Ev['k'] } & Record<string, unknown>, t = T0) =>
  ({ id: `e${n++}`, t: t + n, ...e }) as unknown as Ev
const chars = [1, 2, 3].flatMap((k) => d.chars[k])
const placed = (v: number, t = T0) => [...chars.map((z) => ev({ k: 'place', z, v }, t)), ev({ k: 'done' }, t)]

describe('Lerneinheit', () => {
  test('selbst gewählte Wörter kommen auch bei vielen fälligen Karten dran', () => {
    const evs = [
      ...placed(1),
      ...['银行家', '熊猫', '蝴蝶'].filter((z) => d.byZ.has(z)).map((z) => ev({ k: 'add', z, fam: false })),
    ]
    const own = evs.filter((e) => e.k === 'add').map((e) => (e as { z: string }).z)
    expect(own.length).toBeGreaterThan(0)
    const q = queue(replay(evs, d), d, defaults, T0 + DAY)
    expect(q.due).toBeGreaterThan(60)
    expect(q.cards.map((w) => w.z)).toEqual(expect.arrayContaining(own))
    expect(q.neu).toBe(own.length)
  })
  test('sehr viele vorgemerkte Wörter verteilen sich', () => {
    const many = d.words.filter((w) => w.lv === 5).slice(0, 40)
    const st = replay([...placed(1), ...many.map((w) => ev({ k: 'add', z: w.z, fam: false }))], d)
    expect(queue(st, d, defaults, T0 + DAY).neu).toBe(defaults.newPerDay)
  })
  test('Rückstand: Tage bis zum Aufholen', () => {
    const none = replay(placed(2), d)
    expect(catchUp(none, d, defaults, T0)).toBe(0)
    const st = replay(placed(1), d),
      a = catchUp(st, d, { ...defaults, minutes: 40 }, T0 + DAY)!
    expect(a).toBeGreaterThan(3)
    const b = catchUp(st, d, defaults, T0 + DAY)
    expect(b === null || b > a).toBe(true)
    expect(sessionCap(defaults)).toBe(35)
  })
  test('vom Deutschen aus kommen nur Wörter, die beim Lesen sitzen', () => {
    const base = placed(2),
      st = replay(base, d),
      s = says(st, d, defaults, T0)
    expect(s).toHaveLength(5)
    for (const w of s) expect(st.rec.get(w.z)!.stability).toBeGreaterThanOrEqual(7)
    expect(says(replay(placed(1), d), d, defaults, T0)).toEqual([])
    expect(says(st, d, defaults, T0, s).some((w) => s.includes(w))).toBe(false)
    // Was nicht gewusst war, kommt am nächsten Tag zuerst, die Lesekarte bleibt unberührt
    const after = replay([...base, ev({ k: 'say', z: s[2].z, g: 1, ms: 900 })], d)
    expect(says(after, d, defaults, T0 + 2 * DAY)[0].z).toBe(s[2].z)
    expect(after.rec.get(s[2].z)!.due).toEqual(st.rec.get(s[2].z)!.due)
  })
  test('Serie: heute darf noch fehlen, eine Lücke beendet sie', () => {
    const on = (...days: number[]) =>
      replay(days.map((x) => ev({ k: 'say', z: '我', g: 3, ms: 1 }, T0 - x * DAY)).reverse(), d)
    expect(dayOf(T0) - dayOf(T0 - DAY)).toBe(1)
    expect(streak(on(0, 1, 2), T0 + 60000)).toBe(3)
    expect(streak(on(1, 2), T0)).toBe(2)
    expect(streak(on(0, 2, 3), T0 + 60000)).toBe(1)
    expect(streak(on(2, 3), T0)).toBe(0)
  })
})
describe('Verwechslungen und Töne', () => {
  const ex = parseExamples(readFileSync('public/examples.csv', 'utf8'))
  test('eigene Verwechslungen zuerst, genau eine richtige Lösung', () => {
    const st = replay([...placed(2), ev({ k: 'ear', m: 'pair', z: '买', a: '卖', ms: 1 })], d)
    for (let seed = 1; seed < 30; seed++) {
      let s = seed
      const q = quizzes(st, d, ex, 10, () => (s = (s * 16807) % 2147483647) / 2147483647)
      expect([q[0].z, q[0].o].sort().join('')).toBe(['买', '卖'].sort().join(''))
      expect(q[0].own).toBe(1)
      expect(q).toHaveLength(10)
      for (const x of q) {
        expect(x.zh.split(x.z)).toHaveLength(2)
        expect(x.zh).not.toContain(x.o)
      }
    }
  })
  test('Antworten zählen für Fehlerwerte und Tonstatistik', () => {
    const st = replay(
      [
        ev({ k: 'ear', m: 'pair', z: '买', a: '卖', ms: 1 }),
        ev({ k: 'ear', m: 'tone', z: 'mai3', a: 'mai2', ms: 1 }),
        ev({ k: 'ear', m: 'tone', z: 'ma3', a: 'ma3', ms: 1 }),
      ],
      d,
    )
    expect(st.skill.get('买')!.c).toBeCloseTo(0.2)
    expect(st.tones.get('3')).toEqual({ n: 2, ok: 1 })
    expect(st.n).toBe(3)
  })
  test('Gemeldete Fehler lassen sich abhaken', () => {
    const f = ev({ k: 'flag', z: '银', note: 'Ton' })
    expect(replay([f], d).flags).toMatchObject([{ z: '银', note: 'Ton' }])
    expect(replay([f, ev({ k: 'undo', x: f.id })], d).flags).toEqual([])
  })
})
describe('Dateien', () => {
  test('zu jeder genannten Aufnahme gibt es eine Datei', () => {
    const files = [
      ...audio.w.split(' ').map((z) => recording(z)),
      ...Object.keys(audio.c).map((z) => recording(z)),
      ...Object.entries(TONES).flatMap(([s, t]) => [...t].map((x) => `syl/${s}${x}`)),
    ]
    expect(files.length).toBeGreaterThan(1100)
    for (const f of files) expect(readFileSync(`public/audio/${f}.mp3`).length, f!).toBeGreaterThan(500)
    expect(recording('长')).toMatch(/chang2|zhang3/)
    expect(recording('kein Wort')).toBeNull()
  })
  test('Strichfolgen für fast alle Zeichen, die eigene Mittellinie passt immer', () => {
    const all: Record<string, Glyph> = {}
    for (let i = 0; i < PACKS; i++)
      Object.assign(all, JSON.parse(readFileSync(`public/strokes/${i}.json`, 'utf8')))
    const want = [...new Set(d.words.flatMap((w) => [...w.z]))].filter((c) => /[\u4e00-\u9fff]/.test(c))
    expect(want.filter((c) => all[c]).length / want.length).toBeGreaterThan(0.99)
    expect(all['我'].s).toHaveLength(7)
    expect(packOf('我')).toBe(0x6211 % PACKS)
    for (const c of ['一', '我', '银', '龙']) for (const m of all[c]?.m ?? []) expect(fits(m, m)).toBe(true)
  })
  test('Themen: jedes Wort hat Pinyin und Bedeutung', () => {
    const lex = parseLex(readFileSync('public/lex.csv', 'utf8'))
    for (const t of TOPICS_W) {
      expect(new Set(t.words).size).toBe(t.words.length)
      expect(t.words.filter((z) => !d.byZ.has(z) && !lex.has(z))).toEqual([])
    }
  })
})
test('Strich prüfen: Lage und Richtung zählen', () => {
  const m: P[] = [
    [100, 500],
    [900, 520],
  ]
  expect(even(m, 5)).toHaveLength(5)
  expect(
    fits(
      [
        [130, 460],
        [500, 530],
        [870, 500],
      ],
      m,
    ),
  ).toBe(true)
  expect(
    fits(
      [
        [870, 500],
        [130, 460],
      ],
      m,
    ),
  ).toBe(false)
  expect(
    fits(
      [
        [130, 60],
        [870, 60],
      ],
      m,
    ),
  ).toBe(false)
  expect(
    fits(
      [
        [130, 500],
        [200, 500],
      ],
      m,
    ),
  ).toBe(false)
})
test('Kalender: nächster Termin in Ortszeit, täglich', () => {
  const c = calendar('07:05', new Date(2026, 11, 31, 12))
  expect(c).toContain('DTSTART:20270101T070500\r\n')
  expect(c).toContain('RRULE:FREQ=DAILY')
  expect(calendar('19:00', new Date(2026, 11, 31, 12))).toContain('DTSTART:20261231T190000')
})
test('nur ersetzte Fotos gelten als alt', () => {
  const s = (id: string, t: number, ava?: string) => ({
    id,
    t,
    k: 'set',
    v: ava === undefined ? { en: true } : { ava },
  })
  const p = 'data:image/jpeg;base64,AA'
  expect(oldPhotos([s('a', 1, p), s('b', 2)]).length).toBe(0)
  expect(oldPhotos([s('a', 1, p), s('b', 2, '')]).map((e) => e.id)).toEqual(['a'])
})
