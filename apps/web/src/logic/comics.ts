// Comics: Daten und Regeln ohne Oberfläche
import { joinPy, type Dict, type Ev } from './core'
import json from '../data/comics.json'
import { fixPy, look, segment, type Info, type Lex, type Tok } from './text'

/** x, y, w, h in Prozent des Panels. Blasen dürfen über den Rand auf das Nachbarpanel ragen. */
export type Blase = {
  x: number
  y: number
  w: number
  h: number
  form: 'rund' | 'zacken' | 'handy'
  zipfel?: { seite: 'oben' | 'unten' | 'links' | 'rechts'; bei: number }
  von?: string
  dreh?: number
  zeilen: string[]
  uebersetzung: string
  de: { x: number; y: number } // Mitte des Knopfs „DE“, in Prozent der Blase
  luecke?: string[] // Blase zum Ausfüllen. Hier stehen weitere richtige Sätze neben dem aus „zeilen“.
}
/** Eine von zwei Antworten. ziel: ID eines Panels oder „ende“ */
export type Antwort = { zh: string; de: string; ziel: string }
export type Panel = {
  id?: string // nur nötig, wenn ein Weg hierher führt
  bild: string
  breite: number
  hoehe: number
  alt: string
  blasen: Blase[]
  wahl?: Antwort[]
  weiter?: string // ID oder „ende“, sonst das nächste Panel
}
export type Folge = {
  id: string
  titel: string
  titelDe: string
  hsk?: number // Ziel-Level, siehe stufe.ts
  extra?: string[]
  namen?: string[]
  gloss: Record<string, string>
  panels: Panel[]
}
export type Serie = {
  id: string
  titel: string
  titelDe: string
  text: string
  bild: string
  versteckt?: boolean // nur für Tests
  folgen: Folge[]
}
const ALLE = json.serien as unknown as Serie[]
export const SERIEN = ALLE.filter((s) => !s.versteckt)

export const finde = (id: string) => {
  for (const s of ALLE) {
    const nr = s.folgen.findIndex((f) => f.id === id)
    if (nr >= 0) return { serie: s, folge: s.folgen[nr], nr }
  }
  return null
}
export const satz = (b: Pick<Blase, 'zeilen'>) => b.zeilen.join('')

/** Wörter mit eigener Bedeutung in der Folge bleiben ganz, auch wenn sie im Leser als falsch getrennt gelten. */
export function trenne(
  text: string,
  f: Pick<Folge, 'gloss'>,
  d: Dict,
  lex?: Lex | null,
  no?: Set<string>,
): Tok[] {
  return segment(text, d, lex, no && new Set([...no].filter((z) => !f.gloss[z])))
}
/** Alle Sätze einer Folge: Sprechblasen, Antworten zur Wahl und weitere richtige Lösungen */
export const saetze = (f: Pick<Folge, 'panels'>): string[] =>
  f.panels.flatMap((p) => [
    ...p.blasen.flatMap((b) => [satz(b), ...(b.luecke ?? [])]),
    ...(p.wahl ?? []).map((a) => a.zh),
  ])
export const worte = (f: Folge, d: Dict, lex?: Lex | null, no?: Set<string>): Tok[] =>
  saetze(f).flatMap((s) => trenne(s, f, d, lex, no))

/** Wie look, aber mit der Bedeutung, die das Wort in dieser Folge hat. */
export function schau(z: string, f: Pick<Folge, 'gloss'>, d: Dict, lex?: Lex | null): Info {
  const i = look(z, d, lex)
  return Object.hasOwn(f.gloss, z) ? { ...i, de: f.gloss[z], en: f.gloss[z] } : i
}
export const lesungen = (toks: Tok[], d: Dict, lex?: Lex | null) =>
  fixPy(toks.map(({ t, w }) => [t, w ? look(t, d, lex).py : ''])).map(([, py]) => joinPy(py))
const ZEICHEN: Record<string, string> = { '，': ',', '。': '.', '！': '!', '？': '?', '、': ',', '：': ':' }
/** Ganzer Satz in Pinyin: Shéi gěi wǒ fā xiāoxi? */
export function satzPinyin(toks: Tok[], d: Dict, lex?: Lex | null): string {
  const py = lesungen(toks, d, lex),
    s = toks
      .map(({ t, w }, i) => (w ? ` ${py[i]}` : [...t].map((c) => ZEICHEN[c] ?? c).join('')))
      .join('')
      .trim()
  return s.replace(/(^|[.!?] )(\p{Ll})/gu, (_, vor: string, c: string) => vor + c.toUpperCase())
}

export const gelesenAls = (id: string) => `comic:${id}`
export const NOETIG = 5
export type Stand = { gelesen: boolean; offen: boolean; fehlen: number }
/** Folge 1 ist offen, jede weitere nach der vorigen und NOETIG Wiederholungen danach. Zurückgenommenes zählt nicht. */
export function freigabe(evs: Ev[], folgen: { id: string }[]): Stand[] {
  const undone = new Set(evs.flatMap((e) => (e.k === 'undo' ? [e.x] : []))),
    gilt = evs.filter((e) => !undone.has(e.id)),
    zuerst = (id: string) =>
      gilt.reduce((t, e) => (e.k === 'read' && e.x === gelesenAls(id) ? Math.min(t, e.t) : t), Infinity)
  return folgen.map((f, i) => {
    const gelesen = zuerst(f.id) < Infinity
    if (!i) return { gelesen, offen: true, fehlen: 0 }
    const ab = zuerst(folgen[i - 1].id),
      n = gilt.filter((e) => e.k === 'rev' && e.t > ab).length,
      fehlen = Math.max(0, NOETIG - n)
    return { gelesen, offen: ab < Infinity && !fehlen, fehlen }
  })
}
