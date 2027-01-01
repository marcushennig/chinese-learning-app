import { expect, test } from 'vitest'
import { valid } from '../../../api/src/events.js'
import { area, AVATARS, isAvatar, MAX } from './avatar'
import { cleanSet } from './core'

const photo = (n: number) => 'data:image/jpeg;base64,'.padEnd(n, 'A')
test('nur bekannte Tiere, eingebettete JPEGs oder nichts', () => {
  for (const s of ['', AVATARS[0][0], photo(500), photo(MAX)]) expect(isAvatar(s)).toBe(true)
  for (const s of [
    'https://example.com/a.jpg',
    'data:image/svg+xml;base64,AAAA',
    'data:image/jpeg;base64,AA"onerror',
    photo(MAX + 1),
    '🍕',
    null,
    3,
  ])
    expect(isAvatar(s)).toBe(false)
  expect(cleanSet({ ava: 'https://example.com/a.jpg' })).toEqual({})
  expect(cleanSet({ ava: '' })).toEqual({ ava: '' })
})
test('das größte Foto passt in ein Ereignis, das der Server annimmt', () => {
  expect(valid({ id: 'x'.repeat(64), t: Date.now(), k: 'set', v: { ava: photo(MAX) } })).toBe(true)
  expect(valid({ id: 'x', t: 1, k: 'set', v: { ava: photo(30000) } })).toBe(false)
})
test('Ausschnitt bleibt quadratisch im Bild', () => {
  expect(area(400, 200, { x: 0.5, y: 0.5, zoom: 1 })).toEqual({ x: 100, y: 0, s: 200 })
  expect(area(400, 200, { x: 0, y: 1, zoom: 2 })).toEqual({ x: 0, y: 100, s: 100 })
})
