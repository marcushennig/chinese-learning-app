import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { makeDict, strip } from './core'
import { parseExamples } from './examples-data'
import { fixPy, parseLex, readingTokens } from './text'

const d = makeDict(JSON.parse(readFileSync('src/data/dict.json', 'utf8')))
const lex = parseLex(readFileSync('public/lex.csv', 'utf8'))
const ex = parseExamples(readFileSync('public/examples.csv', 'utf8'))

describe('Beispielsätze', () => {
  test('bis HSK 4 hat jedes Wort drei verschiedene Sätze', () => {
    const bad = d.words.filter(
      (w) => w.lv > 0 && w.lv <= 4 && new Set(ex.get(w.z)?.map((e) => strip(e.zh))).size !== 3,
    )
    expect(bad.map((w) => w.z)).toEqual([])
  })
  test('jeder Satz enthält sein Wort, ist übersetzt und kürzer als 40 Zeichen', () => {
    const bad = [...ex].flatMap(([z, l]) => l.filter((e) => !e.zh.includes(z) || !e.de || e.zh.length > 40))
    expect(bad).toEqual([])
  })
  test('der dritte Satz ist bis HSK 4 fast immer länger als der erste', () => {
    const l = d.words.filter((w) => w.lv > 0 && w.lv <= 4).map((w) => ex.get(w.z)!)
    expect(l.filter((e) => e[2].zh.length > e[0].zh.length).length / l.length).toBeGreaterThan(0.98)
  })
  test('jedes Wort in den Sätzen hat eine Aussprache', () => {
    const all = new Set([...ex.values()].flat().map((e) => e.zh))
    expect([...all].filter((z) => readingTokens(z, d, lex).some(([, py]) => py.includes('?')))).toEqual([])
  })
  test('Zeichen mit mehreren Lesungen richten sich nach den Nachbarn', () => {
    const py = (...t: string[]) => fixPy(t.map((z) => [z, 'x'])).map((x) => x[1])
    expect(py('三', '只', '猫')[1]).toBe('zhī')
    expect(py('认真', '地', '听')[1]).toBe('de')
    expect(py('我', '得', '走')[1]).toBe('děi')
    expect(py('说', '得', '很')[1]).toBe('x')
    expect(py('吃', '不', '了')[2]).toBe('liǎo')
  })
})
