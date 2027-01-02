import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { makeDict } from './core'
import { pruefe } from './stufe'
import { parseLex, segment } from './text'

const d = makeDict(JSON.parse(readFileSync('src/data/dict.json', 'utf8'))),
  lex = parseLex(readFileSync('public/lex.csv', 'utf8')),
  t = (...s: string[]) => s.map((x) => segment(x, d, lex))

test('zählt Wörter und meldet zu schwere', () => {
  const r = pruefe(t('我收到消息。', '我看看。'), d, { hsk: 1 })
  expect(r.woerter.find((w) => w.z === '我')).toMatchObject({ n: 2, lv: 1, art: 'ok' })
  expect(r.woerter.find((w) => w.z === '看看')).toMatchObject({ lv: 1, art: 'ok' })
  expect(r.fehler.some((x) => x.startsWith('消息 ist HSK 4'))).toBe(true)
  expect(r.anteil).toBeLessThan(1)
})
test('extra erlaubt höchstens drei, und nur was vorkommt', () => {
  expect(pruefe(t('我的消息。'), d, { hsk: 1, extra: ['消息'] }).fehler).toEqual([])
  expect(pruefe(t('我的消息。'), d, { hsk: 1, extra: ['消息', '发'] }).fehler).toHaveLength(1)
  expect(pruefe(t('我的消息。'), d, { hsk: 1, extra: ['消息', '的', '我', '发'] }).fehler[0]).toMatch(
    /erlaubt sind 3/,
  )
})
test('Eigennamen zählen nur dort nicht, wo der Name steht', () => {
  const s = ['小龙很美。'],
    ohne = pruefe(t(...s), d, { hsk: 1 }),
    mit = pruefe(t(...s), d, { hsk: 1, namen: ['小龙'] })
  expect(ohne.fehler.length).toBeGreaterThan(mit.fehler.length)
  expect(mit.woerter.some((w) => w.z === '美')).toBe(true)
  expect(mit.woerter.some((w) => w.z.includes('龙'))).toBe(false)
})
test('ohne Ziel-Level ist es ein Fehler', () => {
  expect(pruefe(t('我。'), d, {} as { hsk: number }).fehler).toContain('Das Ziel-Level „hsk“ fehlt.')
})
