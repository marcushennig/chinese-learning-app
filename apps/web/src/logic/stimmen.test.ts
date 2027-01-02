import { expect, test } from 'vitest'
import { finde } from './comics'
import { blasen, datei, groesse, kennung, lies, MAX_BYTES, type Stimme } from './stimmen'

const f = finde('dicke-katze-1')!.folge,
  s: Stimme = {
    k: kennung(f, '0-0', '谁给我发消息？'),
    c: f.id,
    type: 'audio/webm;codecs=opus',
    data: new Uint8Array([0, 1, 250, 255]).buffer,
    t: 5,
  }
test('jede Blase hat eine eigene Kennung', () => {
  const k = blasen(f).map((x) => x.k)
  expect(new Set(k).size).toBe(k.length)
  expect(k[0]).toBe(s.k)
})
test('sichern und laden ergibt dieselbe Aufnahme', () => {
  const { gut, schlecht } = lies(datei([s]))
  expect(schlecht).toBe(0)
  expect({ ...gut[0], data: [...new Uint8Array(gut[0].data)] }).toEqual({ ...s, data: [0, 1, 250, 255] })
})
test('Fremdes wird abgelehnt, Fehlerhaftes ausgelassen', () => {
  expect(() => lies('kein json')).toThrow(/keine Datei/)
  expect(() => lies(JSON.stringify({ app: 'hanzi', version: 1, events: [] }))).toThrow(/keine Datei/)
  const gut = JSON.parse(datei([s]))
  gut.list.push(
    null,
    { ...gut.list[0], type: 'text/html' },
    { ...gut.list[0], k: 'andere/0-0/x' },
    { ...gut.list[0], data: '***' },
    { ...gut.list[0], data: 'A'.repeat(MAX_BYTES * 2) },
  )
  expect(lies(JSON.stringify(gut))).toMatchObject({ schlecht: 5, gut: [{ k: s.k }] })
})
test('Größe', () => {
  expect([groesse(12), groesse(45600), groesse(2340000)]).toEqual(['12 Byte', '46 KB', '2,3 MB'])
})
