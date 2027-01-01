// Wortsuche über den HSK-Wortschatz, eigene Wörter und das große Wörterbuch.
import { plain, type Word } from './core'
import { tones, type Lex } from './text'

type Row = { w: Word; own: boolean; py: string; g: string }
const flat = (p: string) =>
  plain(p)
    .replace(/u:/g, 'v')
    .replace(/[\s'’\d]/g, '')
const row = (w: Word, own: boolean): Row => ({ w, own, py: flat(w.py), g: `${w.de}; ${w.en}`.toLowerCase() })

// Die Aufbereitung von gut 100.000 Einträgen lohnt sich nur einmal.
const cache = new WeakMap<Lex, Row[]>()
function rows(lex: Lex) {
  let r = cache.get(lex)
  if (!r) {
    r = [...lex].map(([z, x]) => row({ z, py: x.py, de: x.de, en: '', lv: 0, fr: 1e6 + z.length }, false))
    cache.set(lex, r)
  }
  return r
}

const WORDS = /[^a-zäöüß]+/
/** Kleiner ist besser, 9 heißt kein Treffer. */
function rank({ w, py, g }: Row, s: string, p: string, han: boolean) {
  if (han) return w.z === s ? 0 : w.z.startsWith(s) ? 1 : w.z.includes(s) ? 2 : s.includes(w.z) ? 3 : 9
  if (p && py === p) return 0
  if (g.includes(s)) {
    const words = g.split(WORDS).filter(Boolean)
    if (words[0] === s) return 0.5
    if (words.includes(s)) return 1
  }
  if (p && py.startsWith(p)) return 2
  return s.length > 2 && g.includes(s) ? 3 : 9
}

/** Beste Treffer zuerst; bei gleicher Güte HSK und eigene Wörter vor dem großen Wörterbuch. */
export function search(q: string, d: { words: Word[]; byZ: Map<string, Word> }, lex?: Lex | null, max = 50) {
  const s = q.normalize('NFC').trim().toLowerCase(),
    p = flat(s),
    han = /[\u4e00-\u9fff]/.test(s)
  if (!s) return []
  const hits: { r: number; x: Row }[] = []
  const add = (x: Row) => {
    const r = rank(x, s, p, han)
    if (r < 9) hits.push({ r, x })
  }
  for (const w of d.words) add(row(w, true))
  if (lex) for (const x of rows(lex)) if (!d.byZ.has(x.w.z)) add(x)
  return hits
    .sort((a, b) => a.r - b.r || +b.x.own - +a.x.own || a.x.w.fr - b.x.w.fr)
    .slice(0, max)
    .map(({ x: { w, own } }): Word => (own ? w : { ...w, py: tones(w.py), en: w.de }))
}
