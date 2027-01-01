import { readFileSync } from 'node:fs'
import { expect, test, describe } from 'vitest'
import {
  align,
  calibration,
  curve,
  DAY,
  defaults,
  forecast,
  joinPy,
  level,
  makeDict,
  plain,
  problems,
  queue,
  recall,
  replay,
  strip,
  wrongKind,
  type Ev,
} from './core'

const d = makeDict(JSON.parse(readFileSync('src/data/dict.json', 'utf8')))
const T0 = Date.UTC(2026, 11, 28, 4)
let n = 0
const id = () => String(++n)
const place = (v: (lv: number, i: number) => 0 | 1 | 2, t = T0): Ev[] => [
  ...[1, 2, 3].flatMap((lv) =>
    d.chars[lv].map((z, i) => ({ id: id(), t, k: 'place' as const, z, v: v(lv, i) })),
  ),
  { id: id(), t, k: 'done' },
]

describe('Wörterbuch', () => {
  test('Zeichenzahl je Stufe liegt nahe am Lehrplan', () => {
    ;[246, 125, 284, 441, 431, 413].forEach((want, i) =>
      expect(Math.abs(d.chars[i + 1].length - want)).toBeLessThan(12),
    )
  })
  test('häufige Partikel haben die richtige Lesung', () => {
    expect(['了', '吗', '吧', '长', '得'].map((z) => d.byZ.get(z)!.py)).toEqual([
      'le',
      'ma',
      'ba',
      'cháng',
      'de',
    ])
  })
  test('Sätze: Silben passen zu den Zeichen', () => {
    for (const s of d.sents)
      for (const [z, py] of s.toks) if (py) expect(py.split(' ').length, z).toBe([...z].length)
  })
})
test('Pinyin', () => {
  expect(joinPy('jīn nián')).toBe('jīnnián')
  expect(joinPy('nǚ ér')).toBe('nǚ’ér')
  expect(plain('Nǚ ér')).toBe('nv er')
})
describe('Tippen', () => {
  test('Vergleich', () => {
    expect(align('我想买菜', '我想卖菜')).toEqual(['我', '想', '卖', '菜'])
    expect(align('我想买菜', '我买菜')).toEqual(['我', null, '买', '菜'])
    expect(align('我买菜', '我想买菜')).toEqual(['我', '买', '菜'])
    expect(align('你好', '')).toEqual([null, null])
  })
  test('gleicher Klang ist Verwechslung, anderer Klang Aussprache', () => {
    expect(wrongKind(d, '买', '卖')).toBe('c')
    expect(wrongKind(d, '买', '大')).toBe('s')
    expect(wrongKind(d, '买', null)).toBe('s')
  })
  test('dreimal 卖 statt 买 macht 买 nach vier Antworten zum Problemzeichen, richtige Antworten lösen es', () => {
    const typ = (a: string, i: number): Ev => ({
      id: id(),
      t: T0 + i * DAY,
      k: 'typ',
      s: '我想买菜。',
      a,
      ms: 5000,
    })
    const bad = [1, 2, 3, 4].map((i) => typ('我想卖菜', i))
    const st = replay(bad, d)
    expect(problems(st).map((p) => p.z + p.e)).toEqual(['买c'])
    expect(st.conf.get('买卖') ?? st.conf.get('卖买')).toBe(4)
    expect(problems(replay([...bad, ...[5, 6, 7, 8, 9].map((i) => typ('我想买菜', i))], d))).toEqual([])
  })
})
describe('Wiederholung', () => {
  test('Vergessenskurve hat bei t = S genau 90 %', () => expect(curve(7, 7)).toBeCloseTo(0.9, 6))
  test('fällig, wenn die Kurve etwa 90 % erreicht', () => {
    const st = replay([{ id: id(), t: T0, k: 'rev', z: '银行', g: 3, ms: 3000 }], d),
      c = st.rec.get('银行')!
    expect(curve((+c.due - T0) / DAY, c.stability)).toBeGreaterThan(0.85)
  })
  test('nach einem Fehler zählt das Wort nicht als gewusst', () => {
    const st = replay([{ id: id(), t: T0, k: 'rev', z: '银行', g: 1, e: 's', ms: 3000 }], d)
    expect(recall(st.rec.get('银行'), T0)).toBe(0)
    expect(st.errs.s).toBe(1)
  })
})
describe('HSK', () => {
  test('nichts gewusst = 0, alles bis HSK 3 gewusst = mindestens 3', () => {
    expect(
      level(
        replay(
          place(() => 0),
          d,
        ),
        d,
        T0,
      ).score,
    ).toBe(0)
    expect(
      level(
        replay(
          place(() => 2),
          d,
        ),
        d,
        T0,
      ).score,
    ).toBeGreaterThanOrEqual(3)
  })
  test('Zwischenstufe', () => {
    const l = level(
      replay(
        place((lv, i) => (lv < 3 || i % 2 ? 2 : 0)),
        d,
      ),
      d,
      T0,
    )
    expect(l.L).toBe(2)
    expect(l.score).toBeGreaterThan(2.1)
    expect(l.score).toBeLessThan(3)
  })
  test('Prognose erst nach 14 Tagen, dann mit plausibler Dauer', () => {
    const evs: Ev[] = place((lv) => (lv < 3 ? 2 : 0))
    const news = d.wordsBy[3]
    let i = 0
    for (let day = 1; day <= 30; day++)
      for (let k = 0; k < 6; k++)
        evs.push({ id: id(), t: T0 + day * DAY + k * 1000, k: 'rev', z: news[i++].z, g: 3, ms: 2500 })
    const early = evs.filter((e) => e.t < T0 + 8 * DAY)
    expect(forecast(early, d, replay(early, d), T0 + 8 * DAY).eta).toBeNull()
    const now = T0 + 30 * DAY + 5000,
      st = replay(evs, d),
      fc = forecast(evs, d, st, now)
    expect(fc.eta!.days).toBeGreaterThan(5)
    expect(fc.eta!.days).toBeLessThan(200)
    expect(fc.eta!.sig).toBeGreaterThan(0)
    expect(fc.hist.length).toBeGreaterThan(28)
    expect(fc.hist.at(-1)!.h).toBeGreaterThan(fc.hist[0].h)
  })
})
test('ohne klaren Zuwachs keine Prognose', () => {
  const evs = place((lv) => (lv === 1 ? 2 : 0))
  for (let q = 1; q <= 30; q++)
    evs.push({ id: id(), t: T0 + q * DAY, k: 'rev', z: d.wordsBy[1][q].z, g: 3, ms: 2000 })
  expect(forecast(evs, d, replay(evs, d), T0 + 30 * DAY).eta).toBeNull()
})
test('Lerneinheit: neue Wörter begrenzt, keine doppelten Karten', () => {
  const evs = place((lv, i) => (lv === 1 ? 2 : i % 3 ? 0 : 1)),
    st = replay(evs, d),
    q = queue(st, d, defaults, T0 + DAY)
  expect(q.neu).toBeLessThanOrEqual(8)
  expect(new Set(q.cards.map((w) => w.z)).size).toBe(q.cards.length)
  expect(q.sents.length).toBe(8)
})
test('Kalibrierung liegt bei passenden Daten nahe am Modell', () => {
  const evs: Ev[] = []
  let seed = 1
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (const w of d.wordsBy[1].slice(0, 200)) {
    let t = T0
    evs.push({ id: id(), t, k: 'rev', z: w.z, g: 3, ms: 2000 })
    const c = replay([{ id: '0', t, k: 'rev', z: w.z, g: 3, ms: 1 }], d).rec.get(w.z)!,
      dt = c.stability * (0.6 + 1.2 * rnd())
    t += dt * DAY
    evs.push({ id: id(), t, k: 'rev', z: w.z, g: rnd() < curve(dt, c.stability) ? 3 : 1, ms: 2000 })
  }
  evs.sort((a, b) => a.t - b.t)
  const pts = calibration(replay(evs, d))
  expect(pts.length).toBeGreaterThan(1)
  for (const p of pts) expect(Math.abs(p.r - p.m)).toBeLessThan(3.5 * p.sig)
})
test('Satzzeichen zählen nicht', () => expect(strip('你好， 吗？')).toBe('你好吗'))
