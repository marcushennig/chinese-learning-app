import { expect, test } from 'vitest'
import { finde, type Folge, type Panel } from './comics'
import { andererWeg, pruefeWege, spur, START, vergleiche, weg, type Gang } from './wege'

const probe = finde('probe-1')!.folge,
  pilot = finde('dicke-katze-1')!.folge,
  blase = probe.panels[3].blasen[0]
const klein = (...panels: Partial<Panel>[]) =>
  ({ ...probe, panels: panels.map((p) => ({ blasen: [], ...p })) }) as unknown as Folge

test('Folgen ohne Mitmach-Elemente zeigen alle Panels', () => {
  expect(weg(pilot, START)).toEqual({ panels: [0, 1, 2, 3, 4, 5], halt: 'ende' })
  expect(andererWeg(pilot, START, [''])).toBeNull()
})
test('eine Entscheidung führt zu anderen Panels und wieder zusammen', () => {
  expect(weg(probe, START)).toEqual({ panels: [0], halt: 'wahl' })
  const a: Gang = { wahl: { hof: 0 }, voll: [] },
    b: Gang = { wahl: { hof: 1 }, voll: ['3-0'] }
  expect(weg(probe, a)).toEqual({ panels: [0, 1, 3], halt: 'luecke' })
  expect(weg(probe, { ...a, voll: ['3-0'] }).halt).toBe('ende')
  expect(weg(probe, b)).toEqual({ panels: [0, 2, 3], halt: 'ende' })
  // Danach der andere Weg, die ausgefüllte Blase bleibt ausgefüllt
  expect(andererWeg(probe, b, [spur(probe, b)])).toEqual({ wahl: { hof: 0 }, voll: ['3-0'] })
  expect(andererWeg(probe, b, ['hof=1', 'hof=0'])).toBeNull()
})
test('mehrere Gabelungen: alle Wege kommen dran', () => {
  const f = klein(
    { id: 'a', wahl: [{ zh: '', de: '', ziel: 'b' }, { zh: '', de: '', ziel: 'c' }] }, // prettier-ignore
    { id: 'b', wahl: [{ zh: '', de: '', ziel: 'c' }, { zh: '', de: '', ziel: 'ende' }] }, // prettier-ignore
    { id: 'c' },
  )
  expect(pruefeWege(f)).toEqual([])
  const gelesen: string[] = []
  let g: Gang | null = { wahl: { a: 0, b: 0 }, voll: [] }
  while (g) {
    // Wer neu abbiegt, entscheidet an der nächsten Gabelung selbst.
    while (weg(f, g).halt === 'wahl') {
      const i: number = weg(f, g).panels.at(-1)!
      g = { ...g, wahl: { ...g.wahl, [f.panels[i].id!]: 0 } }
    }
    gelesen.push(spur(f, g))
    g = andererWeg(f, g, gelesen)
  }
  expect(gelesen).toEqual(['a=0,b=0', 'a=0,b=1', 'a=1'])
})
test('Fehler im Aufbau fallen auf', () => {
  expect(pruefeWege(klein({ id: 'a', weiter: 'b' }, { id: 'b', weiter: 'a' })).join()).toMatch(/im Kreis/)
  expect(pruefeWege(klein({ id: 'a', weiter: 'ende' }, { id: 'b' }))).toEqual([
    'Panel b ist nicht erreichbar.',
  ])
  expect(pruefeWege(klein({ id: 'a', weiter: 'x' })).join()).toMatch(/gibt es nicht/)
})
test('leere Blase: richtig, abweichend und andere richtige Sätze', () => {
  expect(vergleiche(blase, '你叫什么名字？').ok).toBe(true)
  expect(vergleiche(blase, ' 你叫什么名字 ').ok).toBe(true)
  expect(vergleiche(blase, '你叫什么').ok).toBe(true)
  const r = vergleiche(blase, '你叫什么明字')
  expect(r).toMatchObject({ ok: false, falsch: [4], zuviel: 0 })
  expect(r.zeichen.join('')).toBe('你叫什么名字')
  expect(vergleiche(blase, '你叫什么名字啊')).toMatchObject({ ok: false, zuviel: 1 })
})
