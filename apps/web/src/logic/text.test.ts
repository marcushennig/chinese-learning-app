import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { accent, COLORS, contrast, ink, shades } from '../ui/color'
import { DAY, extend, gramDue, makeDict, queue, defaults, replay, type Ev } from './core'
import { sample } from '../services/demo'
import { LESSONS, rich, toks, TOPICS, WORD } from '../content/lessons'
import { STORIES } from '../content/stories'
import { candidates, cover, look, parseLex, readingTokens, segment, sentenceAt, status, tones } from './text'
const d = makeDict(JSON.parse(readFileSync('src/data/dict.json', 'utf8'))),
  lex = parseLex(readFileSync('public/lex.csv', 'utf8')),
  seg = (s: string) =>
    segment(s, d, lex)
      .filter((t) => t.w)
      .map((t) => t.t)
      .join('|')
const T = Date.UTC(2026, 11, 28, 4)
let n = 0
const ev = (e: object, t = T) => ({ id: `${n++}`, t, ...e }) as Ev

test('Töne', () => {
  expect(tones('yin2 hang2')).toBe('yín háng')
  expect(tones('lv4 se4 liu2 dui4 nv3 r5 Ou1')).toBe('lǜ sè liú duì nǚ r Ōu')
})
describe('Worttrennung', () => {
  test.each([
    ['今天天气很好', '今天|天气|很|好'],
    ['我忘了买米饭', '我|忘|了|买|米饭'],
    ['他们在学校门口等', '他们|在|学校|门口|等'],
    ['银行今天不开门', '银行|今天|不|开门'],
    ['我去过上海', '我|去|过|上海'],
    ['他说得很快', '他|说|得|很|快'],
  ])('%s', (a, b) => expect(seg(a)).toBe(b))
  test('nichts geht verloren, Korrektur wirkt', () => {
    const s = '你好！Hello，银行 123。'
    expect(
      segment(s, d, lex)
        .map((t) => t.t)
        .join(''),
    ).toBe(s)
    expect(segment('银行', d, lex, new Set(['银行'])).length).toBe(2)
  })
})
test('Wortstand: neu, lernen, kennen, eigenes Wort', () => {
  const own = [
    ev({ k: 'add', z: '火锅店', fam: true, py: 'huǒ guō diàn', de: 'Feuertopf-Restaurant', s: '去火锅店吧' }),
    ev({ k: 'know', z: '银行' }),
  ]
  extend(d, own)
  const st = replay(own, d)
  expect(status(st, '火锅店')).toBe('learn')
  expect(status(st, '银行')).toBe('known')
  expect(status(st, '电影')).toBe('new')
  expect(queue(st, d, defaults, T + 1000).cards[0].z).toBe('火锅店')
  expect(st.found.get('火锅店')!.s).toContain('火锅店')
  expect(cover(segment('银行，电影', d, lex), st)).toMatchObject({ sure: 0.5, fresh: ['电影'] })
})
test('Texte: speichern, lesen, löschen', () => {
  const e = [
    ev({ k: 'text', x: 'a', title: 'x', body: '你好', src: 'own' }),
    ev({ k: 'read', x: 'a', kn: 1, n: 1 }),
  ]
  expect(replay(e, d).texts.size).toBe(1)
  expect(replay(e, d).reads.length).toBe(1)
  expect(replay([...e, ev({ k: 'del', x: 'a' })], d).texts.size).toBe(0)
})
test('Einstellungen überstehen eine Neuinstallation', () =>
  expect(
    replay([ev({ k: 'set', v: { btn: '#5B9DFF' } }), ev({ k: 'set', v: { minutes: 15 } })], d).set,
  ).toEqual({ btn: '#5B9DFF', minutes: 15 }))
test('Familienwörter zählen nur Unbekanntes', () => {
  const c = candidates(
    [
      { t: '[28.12.26, 19:20] 妈妈: 快来吃火锅，火锅好了', sure: true },
      { t: '宝宝别闹', sure: false },
    ],
    d,
    replay([ev({ k: 'know', z: '吃' })], d),
    lex,
  )
  expect(c.find((q) => q.z === '火锅')?.n).toBe(2)
  expect(c.some((q) => q.z === '吃')).toBe(false)
  expect(c.find((q) => q.z === '宝宝')?.sure).toBe(false)
})
test('Satz um ein Wort', () => {
  const t = segment('你好。我买鱼！再见。', d, lex)
  expect(
    sentenceAt(
      t,
      t.findIndex((x) => x.t === '鱼'),
    ),
  ).toBe('我买鱼！')
})
test('Beispielsätze erhalten Pinyin, Satzzeichen bleiben unverändert', () => {
  expect(readingTokens('我买鱼，ABC！', d, lex)).toEqual([
    ['我', 'wǒ'],
    ['买', 'mǎi'],
    ['鱼', 'yú'],
    ['，ABC！', ''],
  ])
  const empty = makeDict({ words: [], phrases: [], sentences: [] })
  expect(readingTokens('龘。', empty)).toEqual([
    ['龘', '?'],
    ['。', ''],
  ])
  extend(empty, [ev({ k: 'know', z: '龘', py: '', de: '' })])
  expect(readingTokens('龘。', empty)).toEqual([
    ['龘', '?'],
    ['。', ''],
  ])
  expect(look('龘', empty, new Map([['龘', { py: 'da2', de: 'Drache' }]])).py).toBe('dá')
})
describe('Grammatik', () => {
  test('jede Lektion gehört zu genau einem Thema', () => {
    const ids = TOPICS.flatMap((t) => t.ids)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.length).toBe(LESSONS.length)
    for (const g of Object.values(WORD)) expect(ids, g).toContain(g)
  })
  test.each(LESSONS.map((l) => [l.id, l] as const))('%s ist vollständig', (_i, l) => {
    const c = toks(l.cn)
    expect(c.length).toBe(l.labels.length)
    for (const [a, b] of l.links) {
      expect(c[a]).toBeDefined()
      expect(l.de[b]).toBeDefined()
    }
    for (const s of [l.cn, l.bad, l.good, ...l.exs.map((e) => e[0]), ...l.quiz.map((q) => q.q)])
      for (const t of toks(s)) {
        expect(t.z).toMatch(/^[\u4e00-\u9fff]+$/)
        expect(t.y.trim(), `${l.id}: ${t.z}`).not.toBe('')
        expect(t.y, `${l.id}: ${t.z}`).not.toContain('?')
      }
    for (const s of [l.rule, l.hook ?? '', l.limit, ...l.ana, ...l.exs.map((e) => e[1])])
      expect(
        rich(s).every((x) => typeof x !== 'string' || !/[[\]|]/.test(x)),
        s,
      ).toBe(true)
    for (const q of l.quiz)
      for (const a of q.alts ?? [])
        expect([...a].sort().join('')).toBe(
          toks(q.q)
            .map((_, i) => i)
            .join(''),
        )
    expect(
      toks(l.good)
        .map((t) => t.z + t.e)
        .join('') +
        toks(l.cn)
          .map((t) => t.z)
          .join(''),
    ).toMatch(l.find)
  })
  test('höchstens zwei Tage je Woche', () => {
    const o = ['satz', 'le', 'mei'],
      g = (q: number) => ev({ k: 'gram', g: 'satz', ok: true, ms: 1 }, T + q * DAY)
    expect(gramDue(replay([], d), o, T)).toBe('satz')
    expect(gramDue(replay([g(0)], d), o, T + DAY)).toBe('le')
    expect(gramDue(replay([g(0), g(2)], d), o, T + 3 * DAY)).toBeNull()
  })
})
test('Geschichten: jede Zeile übersetzt, alles im Wörterbuch', () => {
  for (const s of STORIES) {
    expect(s.zh.length).toBe(s.de.length)
    for (const t of segment(s.zh.join('\n'), d, lex))
      if (t.w) expect(look(t.t, d, lex).de, `${s.id} ${t.t}`).not.toBe('')
  }
})
test('Beispieltexte haben Pinyin', () => {
  for (const s of d.sents)
    for (const [z, py] of s.toks)
      if (/[\u4e00-\u9fff]/.test(z)) {
        expect(py, s.zh).toBeTruthy()
        expect(py, s.zh).not.toContain('?')
      }
  for (const dictionary of [null, lex]) {
    const missing = [
      ...d.phrases.map(([text]) => text),
      ...STORIES.flatMap((s) => [s.title, ...s.zh]),
    ].flatMap((text) =>
      readingTokens(text, d, dictionary)
        .filter(([z, py]) => /[\u4e00-\u9fff]/.test(z) && (!py || py.includes('?')))
        .map(([z]) => `${z}: ${text}`),
    )
    expect(missing, `${missing.length} fehlende Aussprachen: ${missing.slice(0, 20).join('; ')}`).toEqual([])
  }
})
test('Buttons bleiben in jeder Farbe lesbar', () => {
  for (const h of [
    ...COLORS.map((c) => c[0]),
    '#000000',
    '#FFFFFF',
    '#777777',
    '#FF0000',
    '#00FF00',
    '#0000FF',
    '#808000',
  ]) {
    expect(contrast(h, ink(h)), h).toBeGreaterThan(4.4)
    const g = shades(h)
    g.forEach((c, k) => {
      expect(contrast(c, ink(c)), `${h} Stufe ${k + 1}`).toBeGreaterThan(4.4)
      if (k) expect(contrast(c, '#000000'), `${h} Stufe ${k + 1}`).toBeLessThan(contrast(g[k - 1], '#000000'))
    })
    expect(contrast(accent(h, true), '#192227')).toBeGreaterThan(4.5)
    expect(contrast(accent(h, false), '#F3F6F6')).toBeGreaterThan(4.5)
  }
})
test('Beispieldaten sind gültig', () => {
  const e = sample(d).sort((a, b) => a.t - b.t)
  expect(replay(e, d).reads.length).toBeGreaterThan(5)
})
