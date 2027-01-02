import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { usable, valid } from '../../../api/src/events.js'
import { DAY, dayOf, forecast, level, makeDict, replay, streak, type Ev } from './core'
import { parseExamples } from './examples-data'
import {
  aufgabe,
  auswerten,
  EIGENE,
  LUECKE,
  messe,
  NAMEN,
  reihenfolge,
  SPERRE,
  umfang,
  uhr,
  vergleich,
  vorrat,
  waehle,
  type Modus,
} from './probetest'
import { extraSentences } from './sentences'
import { pruefe, stufe } from './stufe'
import { segment } from './text'

const d = makeDict(JSON.parse(readFileSync('src/data/dict.json', 'utf8')))
d.sents.push(...extraSentences(d))
const v = vorrat(d, parseExamples(readFileSync('public/examples.csv', 'utf8')))

describe('eigene Aufgaben', () => {
  test('Zahl je Stufe und Art', () => {
    const n = (lv: number, art: string) => EIGENE.filter((x) => x.lv === lv && x.art === art).length
    for (const lv of [1, 2, 3]) {
      expect(n(lv, 'dialog')).toBe(10)
      expect(n(lv, 'luecke') + n(lv, 'antwort') + n(lv, 'text')).toBe(15)
      expect(n(lv, 'tippen')).toBe(lv > 1 ? 30 : 0)
    }
    expect(new Set(EIGENE.map((x) => x.id)).size).toBe(EIGENE.length)
  })
  test.each(EIGENE.map((x) => [x.id, x] as const))('%s', (_, x) => {
    const mitLuecke = x.art === 'luecke' || x.art === 'tippen',
      alle = mitLuecke
        ? [x.zh.replace(LUECKE, x.richtig), ...x.falsch]
        : [...x.zh.split('\n'), x.frage ?? '', x.richtig, ...x.falsch],
      toks = alle.map((s) => segment(s, d))
    expect(x.zh.split(LUECKE).length).toBe(mitLuecke ? 2 : 1)
    expect(pruefe(toks, d, { hsk: x.lv, namen: NAMEN }).fehler).toEqual([])
    expect(toks.flat().map((t) => t.t)).toContain(x.wort)
    expect(stufe(x.wort, d)).toBeLessThanOrEqual(x.lv)
    expect(x.de.trim()).not.toBe('')
    if (x.art === 'tippen') return expect(x.falsch).toEqual([])
    expect(x.warum?.trim()).toBeTruthy()
    expect(new Set([x.richtig, ...x.falsch]).size).toBe(3)
    if (x.art === 'dialog') expect(x.zh.split('\n')).toHaveLength(2)
    if (x.art === 'dialog' || x.art === 'text') expect(x.frage).toBeTruthy()
  })
})

const arten = (ids: string[]) => {
  const n: Record<string, number> = {}
  for (const id of ids) {
    const k = /^l[lat]\d/.test(id) ? 'lx' : id.slice(0, 2)
    n[k] = (n[k] ?? 0) + 1
  }
  return n
}
describe('Auswahl', () => {
  test('der Vorrat ist groß genug', () => {
    for (const lv of [1, 2, 3]) {
      expect([...v.s.values()].filter((x) => x.lv === lv).length).toBeGreaterThan(100)
      expect([...v.w.values()].filter((x) => x.lv === lv).length).toBeGreaterThan(100)
    }
  })
  test('feste Zahl je Art, richtige Stufen, drei verschiedene Antworten', () => {
    for (const lv of [1, 2, 3])
      for (const m of ['kurz', 'voll'] as Modus[])
        for (let seed = 1; seed <= (m === 'kurz' ? 40 : 8); seed++) {
          const ids = waehle(v, lv, m, seed),
            { minuten: _, ...soll } = umfang(lv, m),
            a = ids.map((id) => aufgabe(id, seed, v)!)
          expect(arten(ids)).toEqual(soll)
          expect(new Set(ids.map((x) => x.slice(1))).size).toBe(ids.length)
          expect(a.every(Boolean)).toBe(true)
          expect(Math.max(...a.map((x) => stufe(x.wort, d)))).toBeLessThanOrEqual(lv)
          expect(a.filter((x) => stufe(x.wort, d) === lv).length).toBeGreaterThanOrEqual(a.length / 2)
          for (const x of a) if (x.art !== 'tippen') expect(new Set(x.antworten).size, x.id).toBe(3)
        }
  })
  test('gleicher Startwert, gleicher Test', () => {
    const a = waehle(v, 2, 'kurz', 7)
    expect(waehle(v, 2, 'kurz', 7)).toEqual(a)
    expect(waehle(v, 2, 'kurz', 8)).not.toEqual(a)
    expect(a.map((id) => aufgabe(id, 7, v))).toEqual(a.map((id) => aufgabe(id, 7, v)))
  })
  test('Antworten stehen nicht immer an derselben Stelle', () => {
    const wo = waehle(v, 3, 'voll', 3)
      .filter((id) => id[0] !== 's')
      .map((id) => reihenfolge(aufgabe(id, 3, v)!, 3).indexOf(0))
    for (const k of [0, 1, 2]) expect(wo.filter((x) => x === k).length).toBeGreaterThan(8)
  })
  test('Aufgaben aus den letzten drei Tests kommen nicht wieder', () => {
    const tests: { q: string }[] = []
    for (let s = 1; s <= 12; s++) {
      const ids = waehle(v, 2, 'kurz', s, tests),
        alt = new Set(tests.slice(-SPERRE).flatMap((t) => t.q.split(' ')))
      expect(ids.filter((id) => alt.has(id))).toEqual([])
      tests.push({ q: ids.join(' ') })
    }
  })
  test('reicht der Vorrat nicht, kommen die ältesten zuerst wieder', () => {
    // Zehn Dialoge in Stufe 1, der volle Test braucht vier.
    const tests: { q: string }[] = []
    for (let s = 1; s <= 3; s++) tests.push({ q: waehle(v, 1, 'voll', s, tests).join(' ') })
    const hd = (q: string) => q.split(' ').filter((x) => x.startsWith('hd'))
    expect(new Set([...hd(tests[0].q), ...hd(tests[1].q)]).size).toBe(8)
    const dritter = hd(tests[2].q)
    expect(dritter).toHaveLength(4)
    expect(dritter.filter((x) => hd(tests[1].q).includes(x))).toEqual([])
  })
  test('ohne Stimme nur Lesen', () => {
    const ids = waehle(v, 1, 'kurz', 4, [], { nurLesen: true })
    expect(ids).toHaveLength(10)
    expect(ids.every((x) => x[0] === 'l')).toBe(true)
  })
  test('beim Hören klingt keine falsche Antwort wie die richtige', () => {
    for (const x of ['他', '她'])
      if (v.w.has(x))
        for (let s = 0; s < 50; s++)
          expect(aufgabe(`hw${x}`, s, v)!.antworten.slice(1).join()).not.toMatch(/\b(er|sie)\b/)
  })
})

describe('Auswertung', () => {
  test('von Hand nachgerechnet', () => {
    // 14 von 20: p = (0,7 − 1/3) / (2/3) = 0,55. Wilson mit z = 1: Mitte 0,6905, halbe Breite 0,1003
    const m = messe(14, 20)
    expect(m.p).toBeCloseTo(0.55, 6)
    expect(m.lo).toBeCloseTo((0.5902 - 1 / 3) / (2 / 3), 3)
    expect(m.hi).toBeCloseTo((0.7908 - 1 / 3) / (2 / 3), 3)
  })
  test('null und alle richtig haben trotzdem eine Unsicherheit', () => {
    expect(messe(0, 20)).toMatchObject({ p: 0, lo: 0 })
    // (1/3 + 1/40 + √(2/9/20 + 1/1600)) · 20/21 = 4/9
    expect(messe(0, 20).hi).toBeCloseTo(1 / 6, 6)
    expect(messe(20, 20).p).toBe(1)
    expect(messe(20, 20).hi).toBeCloseTo(1, 9)
    expect(messe(20, 20).lo).toBeCloseTo(1 - 1.5 / 21, 6)
    expect(messe(0, 10, 0).hi).toBeCloseTo(1 / 11, 6)
  })
  test('Schreiben wird nicht um Raten bereinigt', () => {
    const e = { q: 'hwa lwb st201 st202', r: '01-0' }
    const r = auswerten(e)
    expect(r.s).toMatchObject({ k: 1, n: 2, p: 0.5 })
    expect(r.h).toMatchObject({ k: 1, n: 1, p: 1 })
    expect(r.l).toMatchObject({ k: 0, n: 1, p: 0 })
    expect(r.alle).toMatchObject({ k: 2, n: 4 })
  })
  test('Vergleich mit der Erwartung', () => {
    const q = Array.from({ length: 20 }, (_, i) => `lw${i}`).join(' ')
    expect(vergleich({ q, r: '0'.repeat(14) + '1'.repeat(6), x: 0.6 })).toBe('passt')
    expect(vergleich({ q, r: '0'.repeat(20), x: 0.3 })).toBe('hoeher')
    expect(vergleich({ q, r: '1'.repeat(20), x: 0.9 })).toBe('niedriger')
  })
  test('Uhr', () => expect([uhr(0), uhr(61000), uhr(3600000)]).toEqual(['0:00', '1:01', '60:00']))
})

test('ein Test ändert weder Karten noch Lerntage noch Prognose', () => {
  const t0 = Date.parse('2026-12-01T10:00:00Z'),
    evs: Ev[] = Array.from({ length: 200 }, (_, i) => ({
      id: `e${i}`,
      t: t0 + Math.floor(i / 10) * DAY + i * 1000,
      k: 'rev' as const,
      z: d.words[i % 90].z,
      g: 3 as const,
      ms: 900,
    })),
    now = t0 + 20 * DAY,
    ids = waehle(v, 3, 'voll', 5),
    e: Ev = { id: 't', t: now - 3600000, k: 'test', lv: 3, m: 'voll', s: 2 ** 31, q: ids.join(' '), r: '0'.repeat(ids.length), x: 0.123456, v: v.stand, o: true } // prettier-ignore
  // Auch der volle Umfang passt in ein Ereignis.
  expect(valid(e)).toBe(true)
  expect(JSON.stringify(e).length).toBeLessThan(1000)
  expect(valid({ ...e, r: '0' })).toBe(false)
  expect(usable({ ...e, lv: 9 })).toBe(false)
  const { tests: a, ...ohne } = replay(evs, d),
    { tests: b, ...mit } = replay([...evs, e], d)
  expect(a).toEqual([])
  expect(b).toHaveLength(1)
  expect(mit).toEqual(ohne)
  const s1 = replay(evs, d),
    s2 = replay([...evs, e], d)
  expect(level(s2, d, now)).toEqual(level(s1, d, now))
  expect(forecast([...evs, e], d, s2, now)).toEqual(forecast(evs, d, s1, now))
  expect(streak(s2, now)).toEqual(streak(s1, now))
  expect(s2.days.get(dayOf(e.t))).toBe(s1.days.get(dayOf(e.t)))
  expect(replay([...evs, e, { id: 'u', t: now, k: 'undo', x: 't' }], d).tests).toEqual([])
})
