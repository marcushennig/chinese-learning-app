import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { CHATS, pinyin, zerlege } from './chats'
import { schau } from './comics'
import { makeDict } from './core'
import { pruefe } from './stufe'
import { parseLex } from './text'

const d = makeDict(JSON.parse(readFileSync('src/data/dict.json', 'utf8'))),
  lex = parseLex(readFileSync('public/lex.csv', 'utf8'))

test('jede Geschichte hat eine eigene ID', () => {
  expect(new Set(CHATS.map((c) => c.id)).size).toBe(CHATS.length)
  expect(CHATS.map((c) => c.hsk)).toEqual([1, 2, 3])
})
test.each(CHATS.map((c) => [c.id, c] as const))('%s: vollständig und im Level', (_, c) => {
  expect(c.nachrichten.length).toBeGreaterThanOrEqual(12)
  expect(c.nachrichten.length).toBeLessThanOrEqual(20)
  expect(c.personen[c.ich]).toBeTruthy()
  for (const n of c.nachrichten) {
    expect(n.zh.trim() && n.de.trim()).toBeTruthy()
    expect(c.personen[n.von]).toBeTruthy()
  }
  const toks = c.nachrichten.map((n) => zerlege(n.zh, c, d, lex))
  expect(pruefe(toks, d, c).fehler).toEqual([])
  const w = new Set(toks.flat().flatMap((t) => (t.w ? [t.t] : [])))
  expect([...w].filter((z) => !schau(z, c, d, lex).de)).toEqual([])
  expect(Object.keys(c.gloss).filter((z) => !w.has(z))).toEqual([])
})
test('Namen bleiben ganz und haben ihre Aussprache', () => {
  const c = CHATS[0],
    t = zerlege('小美，你在哪儿？', c, d, lex)
  expect(t[0]).toEqual({ t: '小美', w: false })
  expect(pinyin(t, c, d, lex)).toBe('Xiǎoměi, nǐ zài nǎr?')
})
