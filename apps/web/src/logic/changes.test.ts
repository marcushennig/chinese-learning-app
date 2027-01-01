// Regeln, die eine Antwort oder Einstufung nachträglich ändern
import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import {
  align,
  cleanSet,
  DAY,
  defaults,
  gramDue,
  level,
  makeDict,
  problems,
  queue,
  replay,
  strip,
  type Ev,
} from './core'
import { LESSONS } from '../content/lessons'
import { extraSentences } from './sentences'
import { status } from './text'

const d = makeDict(JSON.parse(readFileSync('src/data/dict.json', 'utf8')))
const T0 = Date.UTC(2026, 11, 28, 4)
let n = 0
type Loose = { k: Ev['k'] } & Record<string, unknown>
const ev = (e: Loose, t = T0) => ({ id: `e${n++}`, t: t + n, ...e }) as unknown as Ev
const all = [1, 2, 3].flatMap((k) => d.chars[k])
const place = (v: number, t = T0, zs = all) => [
  ...zs.map((z) => ev({ k: 'place', z, v }, t)),
  ev({ k: 'done' }, t),
]

describe('Einstufung wiederholen', () => {
  test('schlechtere Angaben senken den Stand', () => {
    const st = replay([...place(2), ...place(0, T0 + DAY)], d)
    expect(level(st, d, T0 + DAY + 1e5).score).toBe(0)
  })
  test('nur neu bewertete Zeichen ändern sich, geübte Karten behalten ihren Verlauf', () => {
    const z = d.wordsBy[1].find((w) => [...w.z].length === 1)!.z
    const base = [...place(2), ev({ k: 'rev', z, g: 3, ms: 1 }, T0 + DAY)]
    const a = replay(base, d),
      b = replay([...base, ...place(0, T0 + 2 * DAY, [z])], d)
    expect(b.rec.get(z)!.reps).toBe(a.rec.get(z)!.reps)
    expect(b.rec.get(z)!.ok).toBe(false)
    const other = d.wordsBy[2].find((w) => !w.z.includes(z))!.z
    expect(b.rec.get(other)).toEqual(a.rec.get(other))
    const c = replay([...base, ...place(2, T0 + 2 * DAY, [z])], d)
    expect(c.rec.get(z)).toEqual(a.rec.get(z))
  })
})
test('„Wieder üben“ holt ein bekanntes Wort in die nächste Einheit, bis es beantwortet ist', () => {
  const z = '银行',
    base = [...place(2), ev({ k: 'know', z }), ev({ k: 'add', z, fam: false }, T0 + 1e4)]
  const st = replay(base, d)
  expect(status(st, z)).toBe('learn')
  expect(queue(st, d, defaults, T0 + 2e4).cards.some((w) => w.z === z)).toBe(true)
  const after = replay([...base, ev({ k: 'rev', z, g: 4, ms: 1 }, T0 + 3e4)], d)
  expect(queue(after, d, defaults, T0 + 4e4).cards.some((w) => w.z === z)).toBe(false)
})
test('ein vergessenes und ein zusätzliches Zeichen verschieben den Rest nicht', () => {
  expect(align('我今天在家吃面', '今天在家吃面条')).toEqual([null, ...'今天在家吃面'])
  expect(align('我想买菜', '想卖菜了')).toEqual([null, '想', '卖', '菜'])
  expect(align('', '你')).toEqual([])
})
describe('Zurücknehmen und pausieren', () => {
  test('eine zurückgenommene Antwort hinterlässt keine Spur', () => {
    const r = ev({ k: 'rev', z: '银行', g: 1, e: 's', ms: 1 })
    const st = replay([r, ev({ k: 'undo', x: r.id })], d)
    expect([st.rec.size, st.n, st.errs.s, st.days.size, st.skill.size]).toEqual([0, 0, 0, 0, 0])
  })
  test('pausierte Wörter fehlen in der Einheit und lassen sich fortsetzen', () => {
    const z = '银行',
      base = [ev({ k: 'done' }), ev({ k: 'add', z, fam: true }), ev({ k: 'mark', z, pause: true })]
    const has = (e: Ev[]) => queue(replay(e, d), d, defaults, T0 + 1e4).cards.some((w) => w.z === z)
    expect(has(base)).toBe(false)
    expect(has([...base, ev({ k: 'mark', z, pause: false })])).toBe(true)
  })
  test('Familienwort und Worttrennung', () => {
    const st = replay(
      [
        ev({ k: 'add', z: '银行', fam: true }),
        ev({ k: 'mark', z: '银行', fam: false }),
        ev({ k: 'split', z: '银行' }),
        ev({ k: 'mark', z: '银行', split: false }),
      ],
      d,
    )
    expect([st.fam.size, st.split.size, st.added.length]).toEqual([0, 0, 1])
  })
})
test('Grammatik: jede Woche eine neue Lektion trotz Wiederholungen', () => {
  const g: Ev[] = []
  for (let q = 0; q < 364; q++) {
    const t = T0 + q * DAY,
      x = gramDue(replay(g, d), LESSONS.map((l) => l.id), t) // prettier-ignore
    if (x) g.push(ev({ k: 'gram', g: x, ok: true, ms: 1 }, t))
  }
  const neu = new Set(g.map((e) => (e as { g: string }).g)).size
  expect(neu).toBeGreaterThanOrEqual(45)
  expect(g.length - neu).toBeGreaterThanOrEqual(35)
  expect(g.length).toBeLessThanOrEqual(106)
})
describe('Hörsätze', () => {
  const more = extraSentences(d),
    big = { ...d, sents: [...d.sents, ...more] }
  test('viele zusätzliche, eindeutige Sätze mit Aussprache und Übersetzung', () => {
    expect(more.length).toBeGreaterThan(150)
    expect(new Set(big.sents.map((s) => strip(s.zh))).size).toBe(big.sents.length)
    for (const s of more) {
      expect(s.de.length, s.zh).toBeGreaterThan(0)
      expect(s.de, s.zh).not.toMatch(/[[\]|]/)
      expect(s.toks.filter((t) => t[1]).map((t) => t[0]).join(''), s.zh).toBe(strip(s.zh)) // prettier-ignore
    }
  })
  test('eine richtige Antwort ist bei jedem Satz fehlerfrei', () => {
    for (const s of more) {
      const st = replay([ev({ k: 'typ', s: s.zh, a: strip(s.zh), ms: 1 })], big)
      expect(st.errs, s.zh).toEqual({ m: 0, s: 0, c: 0 })
    }
  })
  test('Anfänger bekommen Sätze aus bekannten Zeichen', () => {
    const st = replay([...d.chars[1].map((z) => ev({ k: 'place', z, v: 2 })), ev({ k: 'done' })], big)
    for (const s of queue(st, big, defaults, T0 + 1e4).sents) {
      const cs = [...strip(s.zh)]
      expect(cs.filter((c) => st.prior.get(c)).length / cs.length, s.zh).toBeGreaterThan(0.85)
    }
  })
  test('Sätze mit fälliger Hör-Karte kommen früher', () => {
    const base = place(2),
      now = T0 + 3 * DAY,
      s = big.sents[5]
    const wrong = replay([...base, ev({ k: 'typ', s: s.zh, a: '', ms: 1 })], big),
      right = replay([...base, ev({ k: 'typ', s: s.zh, a: strip(s.zh), ms: 1 })], big)
    const due = (st: typeof wrong) => s.toks.filter(([z, p]) => p && +st.typ.get(z)!.due <= now).length
    expect(due(wrong)).toBeGreaterThan(due(right))
    expect(problems(right)).toEqual([])
  })
})
test('unbrauchbare Einstellungen werden ignoriert', () => {
  expect(cleanSet({ minutes: 'x', theme: 'pink', en: true, newPerDay: 12 } as never)).toEqual({
    en: true,
    newPerDay: 12,
  })
})
