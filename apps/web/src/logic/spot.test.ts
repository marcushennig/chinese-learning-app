import { expect, test } from 'vitest'
import type { Ev } from './core'
import { aged, answered, checkSpot, FORMAT, leadsBack, MAX, OLD, pack, pile, type Spot } from './spot'

const spot = (p: Partial<Spot> = {}): Spot => ({
  n: FORMAT,
  dev: 'laptop',
  at: 1000,
  view: { v: 'learn' },
  prev: { v: 'home' },
  box: { key: 'learn', id: 'b1', t0: 900, fix: { plan: { cards: ['我', '你'] } }, vals: { i: ['', 1] } },
  page: null,
  ...p,
})
const json = (x: unknown) => JSON.parse(JSON.stringify(x))

test('speichern und laden ergibt denselben Stand', () => {
  expect(checkSpot(json(spot()))).toEqual(spot())
  const tief = spot({ view: { v: 'word', z: '我', from: { v: 'text', x: 't', from: { v: 'read' } } } })
  expect(checkSpot(json(tief))).toEqual(tief)
})
test('Kaputtes und Fremdes wird verworfen', () => {
  for (const x of [
    null,
    'x',
    [],
    {},
    { ...spot(), n: 99 },
    { ...spot(), at: 'gestern' },
    { ...spot(), view: { v: 'gibtsnicht' } },
    { ...spot(), view: { v: 'word' }, box: null },
    { ...spot(), view: { v: 'drill', d: 'x' }, box: null },
  ])
    expect(checkSpot(x)).toBeNull()
  // Übung offen, aber ihr Stand ist unlesbar
  expect(checkSpot({ ...spot(), box: { key: 'learn' } })).toBeNull()
})
test('fehlt der Text, bleibt die angefangene Übung erhalten', () => {
  const s = spot({ view: { v: 'text', x: 'weg', from: { v: 'read' } } }),
    has = (v: { v: string }) => v.v !== 'text'
  expect(checkSpot(json(s), has)).toMatchObject({ view: { v: 'home' }, box: { id: 'b1' } })
  expect(checkSpot(json({ ...s, box: null }), has)).toBeNull()
})
test('nach 24 Stunden startet die App auf „Heute“, die Übung bleibt', () => {
  expect(aged(spot(), 1000 + OLD)).toEqual(spot())
  expect(aged(spot(), 1001 + OLD)).toMatchObject({ view: { v: 'home' }, box: { id: 'b1' } })
})
test('der Kartenstapel geht nur einmal über die Leitung', () => {
  const erst = pack(spot(), null) as { box: { fid: string; fix?: object } }
  expect(erst.box.fix).toBeTruthy()
  const dann = pack(spot(), erst.box.fid) as typeof erst
  expect(dann.box.fix).toBeUndefined()
  expect(dann.box.fid).toBe(erst.box.fid)
})
test('ein zu großer Stand wird auf die Ansicht gekürzt', () => {
  const s = spot()
  s.box!.fix.plan = 'x'.repeat(MAX)
  expect(pack(s, null)).toMatchObject({ view: { v: 'home' }, box: null })
})
test('beantwortet ist, was seit Beginn bewertet und nicht zurückgenommen wurde', () => {
  const rev = (id: string, t: number, z: string) => ({ id, t, k: 'rev', z, g: 3, ms: 1 }) as Ev
  const evs = [
    rev('a', 1, '我'),
    rev('b', 10, '你'),
    rev('c', 11, '他'),
    { id: 'u', t: 12, k: 'undo', x: 'c' } as Ev,
  ]
  expect([...answered(evs, 5)]).toEqual(['你'])
})
test('wiederholte Karten stehen an ihrer Stelle', () => {
  expect(pile(['a', 'b', 'c'], [[1, 'x'], [9, 'y']])).toEqual(['a', 'x', 'b', 'c', 'y']) // prettier-ignore
})
test('vom Wort geht es zur Lesestelle zurück', () => {
  const t = { v: 'text' as const, x: 't', from: { v: 'read' as const } }
  expect(leadsBack({ v: 'word', z: '我', from: t }, 'text:t')).toBe(true)
  expect(leadsBack({ v: 'home' }, 'text:t')).toBe(false)
})
