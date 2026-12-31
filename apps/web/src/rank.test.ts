import { expect, test } from 'vitest'
import { cleanSet, dayOf } from './core'
import { monday, places, type RankRow } from './rank'

const now = new Date(2026, 11, 31, 12).getTime() // Donnerstag
test('Woche beginnt am Montag', () => {
  const at = (d: number) => monday(dayOf(new Date(2026, 11, d, 12).getTime()))
  expect(at(28)).toBe(at(31))
  expect(at(27)).toBe(at(28) - 7)
  expect(at(28)).toBe(dayOf(new Date(2026, 11, 28, 12).getTime()))
})
test('Plätze: Gleichstand teilt den Platz, die Vorwoche zählt nicht', () => {
  const w = monday(dayOf(now)),
    r = (name: string, n: number, chars: number, week = w): RankRow => ({
      name,
      ava: '',
      week,
      n,
      chars,
      hsk: 1,
    })
  const list = [r('Alt', 99, 500, w - 7), r('Cem', 5, 10), r('Ada', 5, 20), r('Bo', 9, 20)]
  const show = (by: 'n' | 'chars') => places(list, by, now).map((x) => `${x.place} ${x.name} ${x.v}`)
  expect(show('n')).toEqual(['1 Bo 9', '2 Ada 5', '2 Cem 5', '4 Alt 0'])
  expect(show('chars')).toEqual(['1 Alt 500', '2 Ada 20', '2 Bo 20', '4 Cem 10'])
  expect(places([{ ...r('X', 1, 1), ava: 'https://example.com/x.jpg' }], 'n', now)[0].ava).toBe('')
})
test('Name in den Einstellungen', () => {
  expect(cleanSet({ rank: '  Anna ' })).toEqual({ rank: 'Anna' })
  expect(cleanSet({ rank: '' })).toEqual({ rank: '' })
  expect(cleanSet({ rank: 'x'.repeat(40) })).toEqual({})
})
