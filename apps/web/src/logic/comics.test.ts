import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { finde, freigabe, gelesenAls, saetze, satz, satzPinyin, schau, SERIEN, trenne, worte } from './comics'
import { makeDict, type Ev } from './core'
import { pruefe } from './stufe'
import { look, parseLex } from './text'
import { pruefeWege } from './wege'

const d = makeDict(JSON.parse(readFileSync('src/data/dict.json', 'utf8'))),
  lex = parseLex(readFileSync('public/lex.csv', 'utf8')),
  folgen = [...SERIEN.flatMap((s) => s.folgen), finde('probe-1')!.folge],
  erste = finde('dicke-katze-1')!.folge

describe('Daten', () => {
  test('jede Folge hat eine eigene ID', () => {
    expect(new Set(folgen.map((f) => f.id)).size).toBe(folgen.length)
  })
  test('alle Bilder sind da', () => {
    const fehlt = [...SERIEN.map((s) => s.bild), ...folgen.flatMap((f) => f.panels.map((p) => p.bild))]
    expect(fehlt.filter((b) => !existsSync(`public/${b}`))).toEqual([])
  })
  test.each(folgen.map((f) => [f.id, f] as const))('%s: Blasen, Wörter und Bedeutungen', (_, f) => {
    for (const p of f.panels) {
      expect(p.alt && p.breite > 0 && p.hoehe > 0).toBeTruthy()
      for (const b of p.blasen) {
        expect(satz(b).trim()).not.toBe('')
        expect(b.uebersetzung.trim()).not.toBe('')
        // Ein Zeilenumbruch darf kein Wort zerschneiden.
        expect(b.zeilen.flatMap((z) => trenne(z, f, d, lex)).map((t) => t.t)).toEqual(
          trenne(satz(b), f, d, lex).map((t) => t.t),
        )
      }
    }
    const w = new Set(
      worte(f, d, lex)
        .filter((t) => t.w)
        .map((t) => t.t),
    )
    expect([...w].filter((z) => !schau(z, f, d, lex).de)).toEqual([])
    expect(Object.keys(f.gloss).filter((z) => !w.has(z))).toEqual([])
  })
  test.each(folgen.filter((f) => f.panels.length).map((f) => [f.id, f] as const))(
    '%s: trifft das HSK-Level, jeder Weg endet',
    (_, f) => {
      const toks = saetze(f).map((s) => trenne(s, f, d, lex))
      expect(pruefe(toks, d, { hsk: f.hsk!, extra: f.extra, namen: f.namen }).fehler).toEqual([])
      expect(pruefeWege(f)).toEqual([])
    },
  )
  test('die Probefolge ist für Nutzer nicht zu sehen', () => {
    expect(SERIEN.some((s) => s.versteckt || s.folgen.some((f) => f.id === 'probe-1'))).toBe(false)
  })
})

test('gloss gilt nur im Comic', () => {
  const vorher = look('回头', d, lex)
  expect(schau('回头', erste, d, lex).de).toBe('sich umdrehen')
  expect(look('回头', d, lex)).toEqual(vorher)
  expect(vorher.de).not.toBe('sich umdrehen')
  // ohne Eintrag bleibt es beim Wörterbuch
  expect(schau('包', erste, d, lex)).toEqual(look('包', d, lex))
})
test('Wörter mit eigener Bedeutung bleiben trotz „Falsch getrennt“ ganz', () => {
  expect(trenne('别回头！', erste, d, lex, new Set(['回头'])).map((t) => t.t)).toEqual(['别', '回头', '！'])
})
test('Pinyin für den ganzen Satz', () => {
  expect(satzPinyin(trenne('谁给我发消息？', erste, d, lex), d, lex)).toBe('Shéi gěi wǒ fā xiāoxi?')
})

describe('Freischaltung', () => {
  const zwei = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
  let n = 0
  const ev = (t: number, e: object) => ({ id: `e${n++}`, t, ...e }) as Ev,
    read = (t: number, id: string) => ev(t, { k: 'read', x: gelesenAls(id), kn: 1, n: 1 }),
    revs = (t: number, k: number) =>
      Array.from({ length: k }, (_, i) => ev(t + i, { k: 'rev', z: '我', g: 3, ms: 1 }))
  test('ungelesen: nur die erste ist offen', () => {
    expect(freigabe(revs(1, 9), zwei)).toEqual([
      { gelesen: false, offen: true, fehlen: 0 },
      { gelesen: false, offen: false, fehlen: 5 },
      { gelesen: false, offen: false, fehlen: 5 },
    ])
  })
  test('gelesen mit 4 und mit 5 Wiederholungen', () => {
    expect(freigabe([read(10, 'a'), ...revs(11, 4)], zwei)[1]).toMatchObject({ offen: false, fehlen: 1 })
    expect(freigabe([read(10, 'a'), ...revs(11, 5)], zwei)[1]).toMatchObject({ offen: true, fehlen: 0 })
  })
  test('Wiederholungen vor dem Lesen zählen nicht, erneutes Lesen setzt nicht zurück', () => {
    expect(freigabe([...revs(1, 7), read(10, 'a'), ...revs(11, 2)], zwei)[1].fehlen).toBe(3)
    expect(freigabe([read(10, 'a'), ...revs(11, 5), read(50, 'a')], zwei)[1].offen).toBe(true)
  })
  test('Zurückgenommenes zählt nicht', () => {
    const r = revs(11, 5)
    expect(freigabe([read(10, 'a'), ...r, ev(20, { k: 'undo', x: r[0].id })], zwei)[1].fehlen).toBe(1)
  })
  test('jede Folge zählt ab ihrer Vorgängerin', () => {
    const evs = [read(10, 'a'), ...revs(11, 8), read(30, 'b'), ...revs(31, 1)]
    expect(freigabe(evs, zwei).map((s) => s.fehlen)).toEqual([0, 0, 4])
  })
})
