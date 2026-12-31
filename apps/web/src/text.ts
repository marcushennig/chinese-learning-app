// Worttrennung, Wortstand und Textabdeckung für Leser und Browser-Erweiterung.
import { type Dict, type St, type Word } from './core'
export type Lex = Map<string, { py: string; de: string }>
export type Tok = { t: string; w: boolean } // w: Wort (sonst Satzzeichen, Zahlen, Latein)
export type Status = 'known' | 'learn' | 'new'
const HAN = /[\u4e00-\u9fff]/

const MARKS: Record<string, string> = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', v: 'ǖǘǚǜ' }
/** yin2 hang2 -> yín háng */
export const tones = (p: string) =>
  p
    .split(' ')
    .map((s) => {
      const m = /^([A-Za-z:]+)([1-5])$/.exec(s)
      if (!m) return s.replace(/v/g, 'ü')
      const b = m[1].replace(/u:/g, 'v'),
        n = +m[2],
        low = b.toLowerCase()
      if (n === 5) return b.replace(/v/g, 'ü')
      const i = low.includes('a')
        ? low.indexOf('a')
        : low.includes('e')
          ? low.indexOf('e')
          : low.includes('ou')
            ? low.indexOf('o')
            : Math.max(...[...'iouv'].map((v) => low.lastIndexOf(v)))
      if (i < 0) return b
      const c = MARKS[low[i]][n - 1]
      return (b.slice(0, i) + (b[i] !== low[i] ? c.toUpperCase() : c) + b.slice(i + 1)).replace(/v/g, 'ü')
    })
    .join(' ')

export function parseLex(csv: string): Lex {
  const m: Lex = new Map()
  for (const l of csv.split('\n')) {
    const [z, py, de] = l.split('\t')
    if (de) m.set(z, { py, de })
  }
  return m
}

/** Zerlegt einen Text so, dass die Summe der Wortkosten am kleinsten ist: wenige, häufige Wörter gewinnen. */
export function segment(text: string, d: Dict, lex?: Lex | null, no?: Set<string>): Tok[] {
  const out: Tok[] = []
  for (const run of text.match(/[\u4e00-\u9fff]+|[^\u4e00-\u9fff]+/g) ?? []) {
    if (!HAN.test(run)) {
      out.push({ t: run, w: false })
      continue
    }
    const c = [...run],
      n = c.length,
      best = new Array<number>(n + 1).fill(Infinity),
      len = new Array<number>(n + 1).fill(1)
    best[n] = 0
    for (let i = n - 1; i >= 0; i--)
      for (let k = 1; k <= Math.min(8, n - i); k++) {
        const z = c.slice(i, i + k).join('')
        if (k > 1 && no?.has(z)) continue
        const w = d.byZ.get(z)
        let cost: number
        if (w) cost = 1 + 0.5 * Math.min(1, Math.log(Math.max(1, w.fr)) / 11)
        else if (k === 1) cost = 2.4
        // Seltene Zusammensetzungen aus zwei Grundwörtern (很大) lieber getrennt lassen.
        else if (lex?.has(z))
          cost = c.slice(i, i + k).every((x) => (d.byZ.get(x)?.lv ?? 9) <= 2) ? 1.17 * k : 1.8
        else continue
        if (cost + best[i + k] < best[i] - 1e-9) {
          best[i] = cost + best[i + k]
          len[i] = k
        }
      }
    for (let i = 0; i < n; i += len[i]) out.push({ t: c.slice(i, i + len[i]).join(''), w: true })
  }
  return out
}

export function status(st: St, z: string): Status {
  const c = st.rec.get(z)
  if (c) return c.ok && !c.again && (c.syn || c.stability >= 21) ? 'known' : 'learn'
  return st.added.includes(z) ? 'learn' : 'new'
}
export type Info = { z: string; py: string; de: string; en: string; lv: number }
export function look(z: string, d: Dict, lex?: Lex | null): Info {
  const fallback = () =>
    [...z].map((c) => d.charPy.get(c) || (lex?.get(c)?.py ? tones(lex.get(c)!.py) : '?')).join(' ')
  const w = d.byZ.get(z),
    x = lex?.get(z)
  if (w)
    return { z, py: w.py.trim() || (x?.py ? tones(x.py) : fallback()), de: w.de || w.en, en: w.en, lv: w.lv }
  if (x) return { z, py: x.py.trim() ? tones(x.py) : fallback(), de: x.de, en: x.de, lv: 0 }
  return { z, py: fallback(), de: '', en: '', lv: 0 }
}
const NUM = /^[一二两三四五六七八九十几这那每半百千]+$|^多少$/
/** Einzelne Zeichen mit mehreren Lesungen: die passende aus den Nachbarwörtern bestimmen. */
export function fixPy(t: [string, string][]): [string, string][] {
  return t.map(([z, py], i) => {
    const a = t[i - 1]?.[0] ?? '',
      b = t[i + 1]?.[0] ?? '',
      word = !!t[i + 1]?.[1]
    if (z === '只' && NUM.test(a)) return [z, 'zhī']
    if (z === '地' && [...a].length > 1 && t[i - 1][1] && word && !/^[上下里面]/.test(b)) return [z, 'de']
    if (
      z === '得' &&
      word &&
      /^(我|你|他|她|您|我们|你们|他们|她们|咱们|就|还|都|也|可|总|必|又|只|人|一定)$/.test(a)
    )
      return [z, 'děi']
    if (z === '还' && /^(我|你|他|她|书|钱|给|债)$/.test(b)) return [z, 'huán']
    if (z === '长' && /^(得|出|成|满|大|高|胖)$/.test(b)) return [z, 'zhǎng']
    if (z === '了' && /^(不|得)$/.test(a) && t[i - 2]?.[1]) return [z, 'liǎo']
    return [z, py]
  })
}
export function readingTokens(text: string, d: Dict, lex?: Lex | null): [string, string][] {
  return fixPy(segment(text, d, lex).map(({ t, w }) => [t, w ? look(t, d, lex).py.trim() || '?' : '']))
}
/** Anteil der Wörter im Text, die sicher sitzen, und die verschiedenen neuen Wörter. */
export function cover(toks: Tok[], st: St) {
  const ws = toks.filter((t) => t.w).map((t) => t.t),
    fresh = [...new Set(ws.filter((z) => status(st, z) === 'new'))]
  return {
    sure: ws.length ? ws.filter((z) => status(st, z) === 'known').length / ws.length : 0,
    fresh,
    n: ws.length,
  }
}
export const sentences = (body: string) =>
  body
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
export function sentenceAt(toks: Tok[], i: number): string {
  let a = i,
    b = i
  while (a > 0 && !/[。！？!?\n]/.test(toks[a - 1].t)) a--
  while (b < toks.length - 1 && !/[。！？!?\n]/.test(toks[b].t)) b++
  return toks
    .slice(a, b + 1)
    .map((t) => t.t)
    .join('')
    .replace(/\n/g, '')
    .replace(/^[”"’」\s]+/, '')
    .slice(0, 120)
}
export type Cand = { z: string; n: number; s: string; sure: boolean }
/** Wortvorschläge aus Chats oder Abschriften: häufige Wörter, die noch nicht sitzen. */
export function candidates(lines: { t: string; sure: boolean }[], d: Dict, st: St, lex?: Lex | null): Cand[] {
  const m = new Map<string, Cand>()
  for (const l of lines)
    for (const k of segment(l.t, d, lex, st.split)) {
      if (!k.w || status(st, k.t) !== 'new' || (!d.byZ.has(k.t) && !lex?.has(k.t))) continue
      const e = m.get(k.t) ?? {
        z: k.t,
        n: 0,
        s:
          (l.t.match(/[\u4e00-\u9fff，。？！、]+/g) ?? [])
            .sort((a, b) => b.length - a.length)[0]
            ?.slice(0, 60) ?? '',
        sure: false,
      }
      e.n++
      e.sure ||= l.sure
      m.set(k.t, e)
    }
  return [...m.values()].sort(
    (a, b) => b.n - a.n || (d.byZ.get(a.z)?.fr ?? 1e6) - (d.byZ.get(b.z)?.fr ?? 1e6),
  )
}
export const isHsk = (w: Word | undefined): w is Word => !!w && w.lv > 0
