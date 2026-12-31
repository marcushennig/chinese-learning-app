import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { makeDict } from './core'
import { root } from './origin'

const d = makeDict(JSON.parse(readFileSync('src/data/dict.json', 'utf8')))
const all = [...new Set(d.words.flatMap((w) => [...w.z]))]

describe('Zeichenerklärungen', () => {
  test('jedes Zeichen des Lehrplans hat Text oder Bausteine', () => {
    expect(all.filter((z) => !root(z) || !(root(z)!.text || root(z)!.parts.length))).toEqual([])
  })
  test('bis HSK 4 hat jedes Zeichen einen Satz, und jeder Baustein sagt etwas', () => {
    const z = [1, 2, 3, 4].flatMap((l) => d.chars[l])
    expect(z.length).toBeGreaterThan(1000)
    expect(z.filter((c) => !root(c)!.text)).toEqual([])
    expect(z.filter((c) => root(c)!.parts.some((p) => !(p.name || p.py)))).toEqual([])
  })
  test('kein Zeichen erklärt sich mit sich selbst', () => {
    expect(all.filter((z) => root(z)!.parts.some((p) => p.z === z))).toEqual([])
  })
  test('Bedeutung und Klang werden zum Satz', () => {
    expect(root('妈')!.text).toBe('女 (Frau) gibt die Bedeutung, 马 (mǎ) den Klang.')
    expect(root('海')!.text).toContain('nur noch entfernt ähnlich')
    expect(root('好')).toMatchObject({ art: 's', parts: [{ name: 'Frau' }, { name: 'Kind' }] })
  })
  test('阝 heißt links Hügel und rechts Siedlung', () => {
    expect(root('阳')!.parts[0]).toMatchObject({ z: '阝', name: 'Hügel' })
    expect(root('都')!.parts[0]).toMatchObject({ z: '阝', name: 'Siedlung' })
  })
  test('unbekannte Zeichen bleiben ohne Erklärung', () => {
    expect(root('龘')).toBeUndefined()
    expect(root('constructor')).toBeUndefined()
  })
})
