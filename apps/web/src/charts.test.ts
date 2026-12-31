import { expect, test } from 'vitest'
import { place } from './charts'
import { closing } from './ui'

test('Achsenbeschriftungen bleiben im Bild und überdecken sich nicht', () => {
  for (const x of [46, 60, 90, 150, 300]) {
    const l = place([{ x, s: 'heute' }, { x: x + 20, s: '8. Jan.' }, { x: 308, s: '17. Jan.' }], 46, 308) // prettier-ignore
    expect(l[0].s).toBe('heute')
    l.forEach((a, i) => {
      const w = a.s.length * 7.3
      expect(a.x - w / 2).toBeGreaterThanOrEqual(45.9)
      expect(a.x + w / 2).toBeLessThanOrEqual(308.1)
      for (const b of l.slice(i + 1)) expect(Math.abs(a.x - b.x)).toBeGreaterThan((w + b.s.length * 7.3) / 2)
    })
  }
})
test('nur schließende Satzzeichen gehören zum Wort davor', () => {
  expect(closing('：“')).toBe('：')
  expect(closing('？”')).toBe('？”')
  expect(closing('“')).toBe('')
  expect(closing()).toBe('')
})
