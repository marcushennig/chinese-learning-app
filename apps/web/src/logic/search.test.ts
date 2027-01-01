import { expect, test } from 'vitest'
import type { Word } from './core'
import { search } from './search'
import { parseLex } from './text'

const W = (z: string, py: string, de: string, en: string, fr: number, lv = 1): Word => ({
  z,
  py,
  de,
  en,
  fr,
  lv,
})
const words = [
  W('银行', 'yín háng', 'Bank', 'bank', 500),
  W('钱', 'qián', 'Geld', 'money', 100),
  W('前', 'qián', 'vor; vorn', 'front', 50),
  W('女', 'nǚ', 'Frau', 'woman', 90),
]
const d = { words, byZ: new Map(words.map((w) => [w.z, w])) }
const lex = parseLex(
  '钱\tqian2\tMünze\n钱包\tqian2 bao1\tGeldbeutel, Portemonnaie\n鸭嘴兽\tya1 zui3 shou4\tSchnabeltier\n乾\tqian2\tHimmel\n绿茶\tlu:4 cha2\tgrüner Tee',
)
const z = (q: string, l: typeof lex | null = lex) => search(q, d, l).map((w) => w.z)

test('findet Zeichen, Pinyin mit und ohne Töne und Deutsch', () => {
  expect(z('银行')).toEqual(['银行'])
  expect(z('yinhang')).toEqual(['银行'])
  expect(z('yín háng')).toEqual(['银行'])
  expect(z('yin2 hang2')).toEqual(['银行'])
  expect(z('Bank')).toEqual(['银行'])
  expect(z('nü')).toEqual(['女'])
  expect(z('lücha')).toEqual(['绿茶'])
})
test('sucht auch im großen Wörterbuch und zeigt Tonzeichen', () => {
  expect(search('schnabeltier', d, lex)).toMatchObject([
    { z: '鸭嘴兽', py: 'yā zuǐ shòu', de: 'Schnabeltier', lv: 0 },
  ])
  expect(z('schnabeltier', null)).toEqual([])
})
test('HSK-Wörter stehen bei gleicher Güte vorn und nur einmal da', () => {
  expect(z('qian')).toEqual(['前', '钱', '乾', '钱包'])
  expect(z('钱')).toEqual(['钱', '钱包'])
})
test('leere Suche und reine Satzzeichen finden nichts', () => {
  expect(z('  ')).toEqual([])
  expect(z('?')).toEqual([])
})
