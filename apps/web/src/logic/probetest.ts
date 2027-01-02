// Probetest im HSK-Stil: Vorrat, Auswahl und Auswertung, ohne Oberfläche.
// Aufgaben-IDs beginnen mit dem Teil (h Hören, l Lesen, s Schreiben), dann kommt die Art:
// hw苹果 und lw苹果 Wort, hs… und ls… Satz, hd101 Dialog, ll/la/lt101 Lücke, Antwort, Text, st201 Tippen.
import json from '../data/tests.json'
import { DAY, strip, type Dict, type Ev, type Word } from './core'
import type { Examples } from './examples-data'
import { stufe } from './stufe'
import { segment } from './text'

export type Teil = 'h' | 'l' | 's'
export type Modus = 'kurz' | 'voll'
/** Aus tests.json. zh: Dialogzeilen sind durch Umbrüche getrennt, ＿＿ ist die Lücke. */
export type Eigene = {
  id: string
  lv: number
  art: 'dialog' | 'luecke' | 'antwort' | 'text' | 'tippen'
  zh: string
  frage?: string
  richtig: string
  falsch: string[]
  wort: string
  de: string
  warum?: string
}
/** richtig steht in antworten immer vorn. Gemischt wird erst für die Anzeige. */
export type Aufgabe = {
  id: string
  teil: Teil
  art: 'wort' | 'satz' | Eigene['art']
  lv: number // Stufe des geprüften Worts
  zh: string
  frage?: string
  antworten: string[]
  wort: string
  de: string
  warum?: string
}
export const EIGENE = json.aufgaben as Eigene[]
export const NAMEN = json.namen
export const LUECKE = '＿＿'
type Umfang = Partial<Record<'hw' | 'hs' | 'hd' | 'lw' | 'ls' | 'lx' | 'st' | 'minuten', number>>
export const umfang = (lv: number, m: Modus) => (json.umfang as Record<Modus, Record<string, Umfang>>)[m][lv]
export const STUFEN = [1, 2, 3]

/** Zufall mit Startwert, damit sich jeder Test nachstellen lässt (mulberry32) */
export function wuerfel(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export function mische<T>(list: T[], r: () => number): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
/** Kurze Kennung eines Textes (FNV-1a) */
export function kenn(s: string): number {
  let h = 0x811c9dc5
  for (const c of s) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193) >>> 0
  return h
}

type W = { z: string; lv: number; de: string; py: string; art: string; stamm: Set<string> }
type S = { id: string; zh: string; de: string; lv: number; wort: string; zeichen: Set<string> }
export type Vorrat = { w: Map<string, W>; s: Map<string, S>; e: Map<string, Eigene>; stand: string }

// Erklärungen statt Übersetzungen verraten die Antwort oder sind als Antwort nicht zu verstehen.
const ERKLAERT =
  /Zählwort|Fragewort|Vorschlag|verbindet|zeigt|macht |suffix|Suffix|Vorsilbe|Anrede|Höflich|markiert|Endung|steht |[„“]/
/** Höchstens zwei Bedeutungen, ohne Klammern */
export function kurz(de: string): string {
  const teile = [
    ...new Set(
      de
        .replace(/\s*\([^)]*\)/g, '')
        .split(';')
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  ]
  const zwei = teile.slice(0, 2).join('; ')
  return zwei.length <= 42 ? zwei : (teile[0] ?? '')
}
/** Wortstämme aus der deutschen und englischen Bedeutung, um Überschneidungen zu finden */
const stamm = (w: Word) =>
  new Set(
    `${w.de} ${w.en}`
      .toLowerCase()
      .replace(/\([^)]*\)/g, ' ')
      .match(/[a-zäöüß]{3,}/g)
      ?.filter(
        (x) =>
          !/^(the|etw|jdn|jdm|sich|sein|for|and|und|oder|ein|eine|one|etc|not|with|von|der|die|das)$/.test(x),
      )
      .map((x) => x.slice(0, 5)) ?? [],
  )
const artVon = (de: string) =>
  /^[A-ZÄÖÜ]/.test(de) ? 'nomen' : /^(sich )?[a-zäöüß]+(en|ern|eln)\b/.test(de) ? 'verb' : 'sonst'

/** Was sich automatisch fragen lässt. Der Lernstand spielt dabei keine Rolle. */
export function vorrat(d: Dict, ex: Examples): Vorrat {
  const w = new Map<string, W>(),
    s = new Map<string, S>()
  for (const x of d.words) {
    const de = kurz(x.de)
    if (x.lv < 1 || x.lv > 3 || !de || ERKLAERT.test(x.de) || !/^[a-zäöüß]/i.test(de)) continue
    w.set(x.z, {
      z: x.z,
      lv: x.lv,
      de,
      py: x.py.replace(/\s/g, '').toLowerCase(),
      art: artVon(de),
      stamm: stamm(x),
    })
  }
  const gesehen = new Set<string>()
  const satz = (zh: string, de: string) => {
    const k = strip(zh),
      n = [...k].length
    if (n < 4 || n > 14 || !de || de.length > 80 || gesehen.has(k)) return
    gesehen.add(k)
    let lv = 0,
      wort = '',
      fr = 0
    for (const t of segment(zh, d)) {
      if (!t.w) {
        if (/[a-z0-9]/i.test(t.t)) return
        continue
      }
      const l = stufe(t.t, d),
        f = d.byZ.get(t.t)?.fr ?? 0
      if (!l || l > 3) return
      if (l > lv || (l === lv && f > fr)) {
        lv = l
        wort = t.t
        fr = f
      }
    }
    if (!wort) return
    const id = kenn(k).toString(36)
    if (!s.has(id)) s.set(id, { id, zh, de, lv, wort, zeichen: new Set(k) })
  }
  for (const list of ex.values()) for (const x of list) satz(x.zh, x.de)
  for (const x of d.sents) satz(x.zh, x.de)
  const e = new Map(EIGENE.map((x) => [x.id, x]))
  return {
    w,
    s,
    e,
    // Ändert sich der Vorrat, können sich die falschen Antworten alter Tests ändern.
    stand: kenn([...w.keys(), ...s.keys(), ...e.keys()].join()).toString(36),
  }
}

const gleich = (a: Set<string>, b: Set<string>) => {
  let n = 0
  for (const x of a) if (b.has(x)) n++
  return n / Math.min(a.size, b.size)
}
const deWoerter = (s: string) => new Set(s.toLowerCase().match(/[a-zäöüß]{2,}/g) ?? [])

/** Baut eine Aufgabe aus ihrer ID. Gleicher Startwert und gleicher Vorrat ergeben dieselben Antworten. */
export function aufgabe(id: string, seed: number, v: Vorrat): Aufgabe | null {
  const teil = id[0] as Teil,
    r = wuerfel(seed ^ kenn(id)),
    eigen = v.e.get(id)
  if (eigen) {
    const { richtig, falsch, ...x } = eigen
    return { ...x, teil, lv: eigen.lv, antworten: [richtig, ...falsch] }
  }
  const k = id.slice(2)
  if (id[1] === 'w') {
    const x = v.w.get(k)
    if (!x) return null
    // Gleich klingende Wörter wären beim Hören auch richtig, ebenso ihre Bedeutungen.
    const klang = new Set([...v.w.values()].filter((y) => y.py === x.py).map((y) => y.de)),
      alle = mische([...v.w.values()], r).filter(
        (y) =>
          y.z !== x.z &&
          y.lv === x.lv &&
          y.py !== x.py &&
          !klang.has(y.de) &&
          ![...y.stamm].some((q) => x.stamm.has(q)) &&
          !y.z.includes(x.z) &&
          !x.z.includes(y.z),
      ),
      falsch: W[] = []
    for (const y of [...alle.filter((y) => y.art === x.art), ...alle])
      if (falsch.length < 2 && !falsch.some((f) => f.de === y.de || [...y.stamm].some((q) => f.stamm.has(q))))
        falsch.push(y)
    if (falsch.length < 2) return null
    return { id, teil, art: 'wort', lv: x.lv, zh: x.z, antworten: [x.de, ...falsch.map((y) => y.de)], wort: x.z, de: x.de } // prettier-ignore
  }
  if (id[1] === 's') {
    const x = v.s.get(k)
    if (!x) return null
    const mine = deWoerter(x.de),
      falsch: S[] = []
    for (const streng of [true, false])
      for (const y of mische([...v.s.values()], r)) {
        if (falsch.length === 2) break
        const q = y.de.length / x.de.length
        if (y.lv !== x.lv || (streng && (q < 0.6 || q > 1.7))) continue
        if ([x, ...falsch].some((z) => z.id === y.id || z.de === y.de || gleich(z.zeichen, y.zeichen) > 0.5))
          continue
        if (gleich(mine, deWoerter(y.de)) > 0.6) continue
        falsch.push(y)
      }
    if (falsch.length < 2) return null
    return { id, teil, art: 'satz', lv: x.lv, zh: x.zh, antworten: [x.de, ...falsch.map((y) => y.de)], wort: x.wort, de: x.de } // prettier-ignore
  }
  return null
}
/** Reihenfolge der drei Antworten in der Anzeige: 0 ist die richtige. */
export const reihenfolge = (a: Aufgabe, seed: number) =>
  mische(
    a.antworten.map((_, i) => i),
    wuerfel(seed ^ kenn(`${a.id}!`)),
  )

export type Ergebnis = Extract<Ev, { k: 'test' }>
/** Frühestens nach so vielen Tests kommt eine Aufgabe wieder. */
export const SPERRE = 3
/**
 * Zufällig, aber geschichtet: feste Zahl je Art, mindestens die Hälfte aus der gewählten Stufe.
 * tests: bisherige Ergebnisse, das neueste zuletzt. nurLesen: ohne chinesische Stimme
 */
export function waehle(
  v: Vorrat,
  lv: number,
  m: Modus,
  seed: number,
  tests: { q: string }[] = [],
  { nurLesen = false, hoerbar = (_: string): boolean => true } = {},
): string[] {
  const r = wuerfel(seed),
    u = umfang(lv, m),
    alt = new Map<string, number>() // ohne den Teil: Gehörtes soll auch nicht gleich gelesen werden
  tests.forEach((t, i) => t.q.split(' ').forEach((id) => alt.set(id.slice(1), tests.length - i)))
  const woerter = new Set<string>(),
    belegt = new Set<string>()
  type K = { id: string; lv: number; wort: string }
  const nimm = (list: K[], n: number): string[] => {
    const neu = (x: K) => (alt.get(x.id.slice(1)) ?? Infinity) > SPERRE,
      // Reicht der Vorrat nicht, zuerst die am längsten nicht gezeigten.
      reihe = (l: K[]) => {
        const g = mische(l, r)
        return [
          ...g.filter(neu),
          ...g.filter((x) => !neu(x)).sort((a, b) => alt.get(b.id.slice(1))! - alt.get(a.id.slice(1))!),
        ]
      },
      out: string[] = []
    const fuell = (l: K[], bis: number, doppelt = false) => {
      for (const x of l) {
        if (out.length >= bis) break
        if (belegt.has(x.id.slice(1)) || (!doppelt && woerter.has(x.wort))) continue
        belegt.add(x.id.slice(1))
        woerter.add(x.wort)
        out.push(x.id)
      }
    }
    const hier = reihe(list.filter((x) => x.lv === lv)),
      drunter = reihe(list.filter((x) => x.lv < lv))
    fuell(hier, lv === 1 ? n : Math.ceil(n * 0.6))
    fuell(drunter, n)
    fuell(hier, n)
    fuell([...hier, ...drunter], n, true)
    return mische(out, r)
  }
  const w = [...v.w.values()].filter((x) => x.lv <= lv),
    s = [...v.s.values()].filter((x) => x.lv <= lv),
    e = (art: Eigene['art'][]) =>
      EIGENE.filter((x) => art.includes(x.art) && x.lv <= lv).map((x) => ({
        id: x.id,
        lv: x.lv,
        wort: x.wort,
      })),
    auto = (vor: string, l: { lv: number }[], id: (x: never) => string, wort: (x: never) => string) =>
      l.map((x) => ({ id: vor + id(x as never), lv: x.lv, wort: wort(x as never) }))
  // Erst das Knappe, sonst nimmt ihm ein zufälliges Wort die Aufgabe weg.
  const hd = nurLesen ? [] : nimm(e(['dialog']), u.hd ?? 0),
    lx = nimm(e(['luecke', 'antwort', 'text']), u.lx ?? 0),
    st = nimm(
      e(['tippen']).filter((x) => x.lv > 1),
      u.st ?? 0,
    ),
    hw = nurLesen ? [] : nimm(auto('hw', w.filter((x) => hoerbar(x.z)), (x: W) => x.z, (x: W) => x.z), u.hw ?? 0), // prettier-ignore
    hs = nurLesen ? [] : nimm(auto('hs', s, (x: S) => x.id, (x: S) => x.wort), u.hs ?? 0), // prettier-ignore
    lw = nimm(
      auto(
        'lw',
        w,
        (x: W) => x.z,
        (x: W) => x.z,
      ),
      u.lw ?? 0,
    ),
    ls = nimm(
      auto(
        'ls',
        s,
        (x: S) => x.id,
        (x: S) => x.wort,
      ),
      u.ls ?? 0,
    )
  return [...hw, ...hs, ...hd, ...lw, ...ls, ...lx, ...st]
}

// --- Auswertung ---
export type Mass = { k: number; n: number; p: number; lo: number; hi: number }
const klemm = (x: number) => Math.min(1, Math.max(0, x))
/**
 * Um Ratetreffer bereinigter Anteil. mc: wie viele der n Aufgaben drei Antworten haben.
 * lo und hi: Wilson-Intervall für z Standardabweichungen, genauso umgerechnet
 */
export function messe(k: number, n: number, mc = n, z = 1): Mass {
  if (!n) return { k, n, p: 0, lo: 0, hi: 1 }
  const g = mc / 3 / n,
    q = k / n,
    um = (x: number) => klemm((x - g) / (1 - g)),
    grenze = (q: number, s: 1 | -1) =>
      ((q + (z * z) / (2 * n) + s * z * Math.sqrt((q * (1 - q)) / n + (z * z) / (4 * n * n))) * n) /
      (n + z * z)
  // Wer schlechter als geraten abschneidet, hat Pech gehabt. Die Obergrenze rechnet dann ab der Ratequote,
  // sonst stünde dort eine Unsicherheit von null.
  return { k, n, p: um(q), lo: um(grenze(q, -1)), hi: um(grenze(Math.max(q, g), 1)) }
}
export const richtig = (c: string) => c === '0'
export function auswerten(e: Pick<Ergebnis, 'q' | 'r'>, z = 1) {
  const ids = e.q.split(' '),
    teil = (t?: Teil) => {
      const r = ids.flatMap((id, i) => (!t || id[0] === t ? [[id[0], e.r[i]] as const] : []))
      return messe(r.filter((x) => richtig(x[1])).length, r.length, r.filter((x) => x[0] !== 's').length, z)
    }
  return { h: teil('h'), l: teil('l'), s: teil('s'), alle: teil() }
}
/** Passt die Erwartung der App zur Messung? Erst außerhalb von zwei Sigma ist der Unterschied auffällig. */
export function vergleich(e: Pick<Ergebnis, 'q' | 'r' | 'x'>): 'passt' | 'hoeher' | 'niedriger' {
  const { lo, hi } = auswerten(e, 2).alle
  return e.x < lo ? 'hoeher' : e.x > hi ? 'niedriger' : 'passt'
}
/** Dauer in ganzen Minuten für die Anzeige */
export const uhr = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
export const tageHer = (t: number, now: number) => Math.floor((now - t) / DAY)
