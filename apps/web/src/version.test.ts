import { expect, test } from 'vitest'
import { label, newer, VERSION } from './version'

const answer = (body: unknown, ok = true) =>
  (async () => ({ ok, json: async () => body })) as unknown as typeof fetch
test('meldet nur eine andere veröffentlichte Version', async () => {
  const v = { version: '9.9.9', commit: 'abc1234', date: '2026-12-31' }
  expect(await newer(answer(v))).toEqual(v)
  expect(await newer(answer(VERSION))).toBeNull()
  expect(await newer(answer(null))).toBeNull()
  expect(await newer(answer(v, false))).toBeNull()
  expect(
    await newer(async () => {
      throw new Error('kein Netz')
    }),
  ).toBeNull()
})
test('Anzeige mit und ohne Angaben aus GitHub', () => {
  expect(label({ version: '2.0.7', commit: 'abc1234', date: '2026-12-31' })).toBe(
    'Version 2.0.7 (abc1234, 31.12.2026)',
  )
  expect(label({ version: '2.0.0-lokal', commit: '', date: '' })).toBe('Version 2.0.0-lokal')
})
