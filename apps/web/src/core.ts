// Lernlogik ohne Oberfläche. Einzige Quelle ist die Liste der Ereignisse,
// daraus wird jeder Stand (Karten, Zeichenprofile, HSK) neu berechnet.
import { fsrs, createEmptyCard, State, type Card, type Grade } from 'ts-fsrs'

export const DAY = 86400000
export type Err = 'm' | 's' | 'c' // Bedeutung, Aussprache, Verwechslung
type Base = { id: string; t: number }
export type Ev =
  | (Base & { k: 'place'; z: string; v: 0 | 1 | 2 })                          // Einstufung eines Zeichens
  | (Base & { k: 'done' })                                                    // Einstufung beendet
  | (Base & { k: 'rev'; z: string; g: 1 | 2 | 3 | 4; e?: Err; ms: number })   // Karte erkannt
  | (Base & { k: 'typ'; s: string; a: string; ms: number })                   // Satz getippt
  | (Base & { k: 'add'; z: string; fam: boolean; py?: string; de?: string; s?: string; u?: string }) // Wort vorgemerkt / Familie, mit Fundstelle
  | (Base & { k: 'know'; z: string; py?: string; de?: string })               // „Kenne ich“ beim Lesen
  | (Base & { k: 'text'; x: string; title: string; body: string; src: 'ai' | 'own' | 'web'; de?: string; u?: string })
  | (Base & { k: 'read'; x: string; kn: number; n: number })                  // Text gelesen, Anteil bekannter Wörter, Wortzahl
  | (Base & { k: 'del'; x: string })                                          // eigenen Text ausblenden
  | (Base & { k: 'split'; z: string })                                        // Korrektur der Worttrennung
  | (Base & { k: 'gram'; g: string; ok: boolean; ms: number })                // Grammatik-Übung
  | (Base & { k: 'set'; v: Partial<Settings> })                               // Einstellungen, damit sie eine Neuinstallation überstehen

export type Word = { z: string; py: string; de: string; en: string; lv: number; fr: number }
export type Sent = { zh: string; toks: [string, string][]; de: string }
export type Dict = {
  words: Word[]; byZ: Map<string, Word>; phrases: [string, string][]; sents: Sent[]
  chars: string[][]; charLv: Map<string, number>; charPy: Map<string, string>; wordsBy: Word[][]
}
export type Skill = { m: number; s: number; c: number; n: number; hist: number[]; problem: boolean }
export type CardX = Card & { ok: boolean; syn: boolean; born: number }
export type St = {
  rec: Map<string, CardX>; typ: Map<string, CardX>; prior: Map<string, number>; skill: Map<string, Skill>
  conf: Map<string, number>; fam: Set<string>; added: string[]; placed: number | null
  calib: { x: number; ok: boolean }[]; errs: Record<Err, number>; ms: number[]; sentT: Map<string, number>
  days: Map<number, number>; n: number
  texts: Map<string, TextX>; reads: { x: string; t: number; kn: number; n: number }[]; split: Set<string>; found: Map<string, { s: string; u?: string }>
  gram: Map<string, CardX>; gramT: number[]; set: Partial<Settings>
}
export type TextX = { x: string; title: string; body: string; src: 'ai' | 'own' | 'web'; de?: string; u?: string; t: number }

export const f = fsrs({ request_retention: 0.9, enable_fuzz: false, enable_short_term: false, maximum_interval: 3650 })
export const curve = (t: number, S: number) => f.forgetting_curve(Math.max(0, t), S)
const PRIOR = [0, 0.5, 0.9]
const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.codePointAt(0)!) >>> 0; return h }
export const dayOf = (t: number) => { const d = new Date(t); return Math.floor((t - d.getTimezoneOffset() * 60000) / DAY) }

export const plain = (p: string) => p.toLowerCase().replace(/[üǖǘǚǜ]/g, 'v').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
export const joinPy = (p: string) => p.split(' ').reduce((a, s) => a + (a && /^[aeoāáǎàēéěèōóǒò]/.test(s) ? '’' : '') + s, '')

export function makeDict(raw: { words: [string, string, string, string, number, number][]; phrases: [string, string][]; sentences: [[string, string][], string][] }): Dict {
  const words = raw.words.map(([z, py, de, en, lv, fr]) => ({ z, py, de, en, lv, fr }))
  const chars: string[][] = Array.from({ length: 8 }, () => []), wordsBy: Word[][] = Array.from({ length: 8 }, () => [])
  const charLv = new Map<string, number>(), charPy = new Map<string, string>(), byZ = new Map<string, Word>()
  const byFreq = [...words].sort((a, b) => a.lv - b.lv || a.fr - b.fr)
  for (const w of byFreq) {
    byZ.set(w.z, w); wordsBy[w.lv].push(w)
    const syl = w.py.split(' ')
    ;[...w.z].forEach((c, i) => {
      if (!charLv.has(c)) { charLv.set(c, w.lv); chars[w.lv].push(c) }
      if (!charPy.has(c) && syl.length === [...w.z].length) charPy.set(c, syl[i])
    })
  }
  for (const w of words) if ([...w.z].length === 1) charPy.set(w.z, w.py)
  const sents = raw.sentences.map(([toks, de]) => ({ zh: toks.map((t) => t[0]).join(''), toks, de }))
  return { words, byZ, phrases: raw.phrases, sents, chars, charLv, charPy, wordsBy }
}

/** Nimmt eigene Wörter (Familie, Websites) ins Wörterbuch auf. Stufe 0 heißt: nicht aus der HSK-Liste. */
export function extend(d: Dict, evs: Ev[]) {
  for (const e of evs) if ((e.k === 'add' || e.k === 'know') && e.py !== undefined && !d.byZ.has(e.z)) {
    const w: Word = { z: e.z, py: e.py, de: e.de ?? '', en: '', lv: 0, fr: 30000 }
    d.byZ.set(e.z, w); d.words.push(w)
  }
}

export const strip = (s: string) => s.replace(/[\s，。？！、,.?!:：“”"]/g, '')

/** Vergleicht Zeichen für Zeichen; bei verschiedener Länge über die längste gemeinsame Folge. */
export function align(target: string, answer: string): (string | null)[] {
  const a = [...target], b = [...answer]
  if (a.length === b.length) return b
  const L = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--)
    L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1])
  const out: (string | null)[] = []; let j = 0
  for (let i = 0; i < a.length; i++) {
    if (j < b.length && a[i] === b[j]) { out.push(b[j++]); continue }
    while (j < b.length && L[i][j + 1] === L[i][j] && L[i + 1][j] < L[i][j]) j++
    if (j < b.length && a[i] === b[j]) out.push(b[j++]); else out.push(null)
  }
  return out
}

export function wrongKind(d: Dict, want: string, got: string | null): Err {
  if (!got) return 's'
  return plain(d.charPy.get(want) ?? '?') === plain(d.charPy.get(got) ?? '!') ? 'c' : 's'
}

const fresh = (t: number): CardX => ({ ...createEmptyCard(new Date(t)), ok: false, syn: false, born: t })
const newState = (): St => ({
  rec: new Map(), typ: new Map(), prior: new Map(), skill: new Map(), conf: new Map(), fam: new Set(), added: [], placed: null,
  calib: [], errs: { m: 0, s: 0, c: 0 }, ms: [], sentT: new Map(), days: new Map(), n: 0,
  texts: new Map(), reads: [], split: new Set(), found: new Map(), gram: new Map(), gramT: [], set: {},
})

function touch(st: St, ch: string, upd: Partial<Record<Err, number>>, mark: number) {
  const k = st.skill.get(ch) ?? { m: 0, s: 0, c: 0, n: 0, hist: [], problem: false }
  for (const e of ['m', 's', 'c'] as Err[]) if (upd[e] !== undefined) k[e] = 0.8 * k[e] + 0.2 * upd[e]!
  k.n++; k.hist = [...k.hist.slice(-9), mark]
  const top = Math.max(k.m, k.s, k.c)
  if (top >= 0.4 && k.n >= 4) k.problem = true
  if (top < 0.2) k.problem = false
  st.skill.set(ch, k)
}

function review(map: Map<string, CardX>, z: string, g: Grade, t: number): { x: number; ok: boolean } | null {
  const c = map.get(z) ?? fresh(t)
  const el = c.last_review ? (t - +c.last_review) / DAY : 0
  const point = c.last_review && el >= 0.5 && !c.syn ? { x: el / c.stability, ok: g > 1 } : null
  const n = f.next(c, new Date(t), g).card
  map.set(z, { ...n, ok: g > 1, syn: false, born: c.born })
  return point
}

export function replay(evs: Ev[], d: Dict, onDay?: (day: number, st: St, t: number) => void): St {
  const st = newState()
  let last: number | null = null
  for (const ev of evs) {
    const day = dayOf(ev.t)
    if (onDay && last !== null) for (let q = last; q < day; q++) onDay(q, st, ev.t - (day - q) * DAY)
    last = day
    if (ev.k === 'place') st.prior.set(ev.z, ev.v)
    else if (ev.k === 'add') { if (ev.fam) st.fam.add(ev.z); st.added.push(ev.z); if (ev.s) st.found.set(ev.z, { s: ev.s, u: ev.u }) }
    else if (ev.k === 'know') { const c = st.rec.get(ev.z) ?? fresh(ev.t); st.rec.set(ev.z, { ...c, stability: Math.max(30, c.stability), difficulty: c.difficulty || 5, state: State.Review, reps: Math.max(1, c.reps), last_review: new Date(ev.t), due: new Date(ev.t + 30 * DAY), scheduled_days: 30, ok: true, syn: true }) }
    else if (ev.k === 'text') st.texts.set(ev.x, { x: ev.x, title: ev.title, body: ev.body, src: ev.src, de: ev.de, u: ev.u, t: ev.t })
    else if (ev.k === 'read') { st.reads.push({ x: ev.x, t: ev.t, kn: ev.kn, n: ev.n }); st.days.set(day, (st.days.get(day) ?? 0) + 1) }
    else if (ev.k === 'del') st.texts.delete(ev.x)
    else if (ev.k === 'split') st.split.add(ev.z)
    else if (ev.k === 'gram') { review(st.gram, ev.g, ev.ok ? 3 : 1, ev.t); st.gramT.push(ev.t); st.n++; st.days.set(day, (st.days.get(day) ?? 0) + 1) }
    else if (ev.k === 'set') Object.assign(st.set, ev.v)
    else if (ev.k === 'done') {
      st.placed ??= ev.t
      for (const w of d.words) {
        if (w.lv < 1 || w.lv > 3 || st.rec.has(w.z)) continue
        const v = Math.min(...[...w.z].map((c) => st.prior.get(c) ?? 0))
        if (!v) continue
        // Bekannte Wörter kommen gestreut über 1 bis 6 Wochen zur Kontrolle, unsichere sofort.
        const S = v === 2 ? 7 + (hash(w.z) % 36) : 1
        st.rec.set(w.z, { ...fresh(ev.t), stability: S, difficulty: 5, state: State.Review, reps: 1, last_review: new Date(ev.t - (v === 1 ? DAY * 2 : 0)), due: new Date(ev.t + (v === 2 ? S * DAY : 0)), scheduled_days: S, ok: v === 2, syn: true })
      }
    } else if (ev.k === 'rev') {
      const p = review(st.rec, ev.z, ev.g, ev.t); if (p) st.calib.push(p)
      st.n++; st.days.set(day, (st.days.get(day) ?? 0) + 1); st.ms.push(ev.ms)
      const cs = [...ev.z], slow = ev.ms > 8000 ? 0.4 : 0
      if (ev.g > 1) for (const c of cs) touch(st, c, { m: slow, s: slow, c: 0 }, slow ? 1 : 0)
      else { const e = ev.e ?? 'm'; st.errs[e]++; for (const c of cs) touch(st, c, { [e]: 1 / cs.length }, 2) }
    } else if (ev.k === 'typ') {
      const s = d.sents.find((q) => q.zh === ev.s); st.sentT.set(ev.s, ev.t)
      st.n++; st.days.set(day, (st.days.get(day) ?? 0) + 1)
      if (!s) continue
      const got = align(strip(s.zh), strip(ev.a)); let i = 0
      for (const [z, py] of s.toks) {
        if (!py) continue
        let good = true
        for (const c of z) {
          const g = got[i++]
          if (g === c) touch(st, c, { s: 0, c: 0 }, 0)
          else {
            good = false; const e = wrongKind(d, c, g); st.errs[e]++; touch(st, c, { [e]: 1 }, 2)
            if (e === 'c' && g) { const key = [c, g].sort().join(''); st.conf.set(key, (st.conf.get(key) ?? 0) + 1) }
          }
        }
        review(st.typ, z, good ? 3 : 1, ev.t)
      }
    }
  }
  return st
}

/** Wahrscheinlichkeit, ein Wort jetzt zu wissen. Nach einem Fehler zählt es bis zur nächsten richtigen Antwort als 0. */
export const recall = (c: CardX | undefined, t: number) => !c || !c.ok || !c.last_review ? 0 : curve((t - +c.last_review) / DAY, c.stability)

export function charRecall(st: St, t: number): Map<string, number> {
  const m = new Map<string, number>(), seen = new Set<string>()
  for (const [z, c] of st.rec) { const r = recall(c, t); for (const ch of z) { seen.add(ch); if (r > (m.get(ch) ?? 0)) m.set(ch, r) } }
  for (const [ch, v] of st.prior) if (!seen.has(ch)) m.set(ch, PRIOR[v])
  return m
}

export const NEED = 0.8
export type Lvl = { score: number; L: number; next: number; ch: { have: number; need: number; p: number }; wo: { have: number; need: number; p: number } }
const known = (st: St, d: Dict, k: number, t: number, cr = charRecall(st, t)) => ({
  ch: d.chars[k].reduce((a, c) => a + (cr.get(c) ?? 0), 0), wo: d.wordsBy[k].reduce((a, w) => a + recall(st.rec.get(w.z), t), 0),
})
export function level(st: St, d: Dict, t: number): Lvl {
  const cr = charRecall(st, t)
  for (let k = 1; k <= 7; k++) {
    const h = known(st, d, k, t, cr), nc = NEED * d.chars[k].length, nw = NEED * d.wordsBy[k].length
    const pc = Math.min(1, h.ch / nc), pw = Math.min(1, h.wo / nw)
    if (Math.min(pc, pw) < 1 || k === 7)
      return { score: k - 1 + Math.min(pc, pw, 0.999), L: k - 1, next: k, ch: { have: h.ch, need: nc, p: pc }, wo: { have: h.wo, need: nw, p: pw } }
  }
  throw new Error('unreachable')
}

export function fit(x: number[], y: number[]) {
  const n = x.length, mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n
  const sxx = x.reduce((a, v) => a + (v - mx) ** 2, 0), b = x.reduce((a, v, i) => a + (v - mx) * (y[i] - my), 0) / sxx
  const ss = y.reduce((a, v, i) => a + (v - my - b * (x[i] - mx)) ** 2, 0)
  return { b, sb: Math.sqrt(ss / Math.max(1, n - 2) / sxx) }
}

export type Fc = { hist: { day: number; h: number }[]; eta: null | { days: number; sig: number; rate: number; srate: number; unit: string }; readyDay: number | null }
/** Lerntempo aus den letzten 28 Tagen; keine Prognose vor 14 Tagen oder wenn der Zuwachs im Rauschen liegt. */
export function forecast(evs: Ev[], d: Dict, st: St, now: number): Fc {
  if (!st.placed) return { hist: [], eta: null, readyDay: null }
  const lv = level(st, d, now), today = dayOf(now), hist: Fc['hist'] = [], x: number[] = [], yc: number[] = [], yw: number[] = []
  const take = (day: number, s: St, t: number) => {
    if (!s.placed || day < today - 90) return
    hist.push({ day, h: level(s, d, t).score })
    if (day >= today - 28) { const k = known(s, d, lv.next, t); x.push(day); yc.push(k.ch); yw.push(k.wo) }
  }
  replay(evs, d, take)
  for (let q = dayOf(evs[evs.length - 1].t); q <= today; q++) take(q, st, now - (today - q) * DAY)
  const start = dayOf(st.placed), readyDay = start + 14
  if (today < readyDay || x.length < 5) return { hist, eta: null, readyDay }
  const est = ([['Zeichen', yc, lv.ch], ['Wörter', yw, lv.wo]] as const).filter(([, , q]) => q.p < 1).map(([unit, y, q]) => {
    const { b, sb } = fit(x, y as number[]); const days = b > 0 ? (q.need - q.have) / b : Infinity
    return { days, sig: days * sb / Math.abs(b), rate: b, srate: sb, unit }
  }).sort((a, b) => b.days - a.days)[0]
  return { hist, eta: est && est.days < 1095 && est.rate > 2 * est.srate ? est : null, readyDay: null }
}

export const freqF = (w: Word) => Math.max(0.02, 1 - Math.log(Math.max(1, w.fr)) / Math.log(60000))
export type Settings = { minutes: number; newPerDay: number; theme: 'auto' | 'dark' | 'light'; en: boolean; btn: string; pin: 'all' | 'new' | 'off' }
export const defaults: Settings = { minutes: 25, newPerDay: 8, theme: 'dark', en: false, btn: '#F2B84B', pin: 'new' }

export function problems(st: St) {
  return [...st.skill].filter(([, k]) => k.problem).map(([z, k]) => {
    const e = (['m', 's', 'c'] as Err[]).sort((a, b) => k[b] - k[a])[0]
    return { z, e, v: k[e], n: k.n }
  }).sort((a, b) => b.v - a.v)
}

export function queue(st: St, d: Dict, set: Settings, now: number) {
  const B = (z: string) => (st.fam.has(z) ? 1.5 : 1), eod = (dayOf(now) + 1) * DAY + new Date(now).getTimezoneOffset() * 60000
  const due = [...st.rec].filter(([z, c]) => +c.due < eod && d.byZ.has(z))
    .map(([z, c]) => ({ w: d.byZ.get(z)!, p: freqF(d.byZ.get(z)!) * B(z) * (1 - recall(c, now) + 0.01) })).sort((a, b) => b.p - a.p).map((q) => q.w)
  const intro = [...st.rec.values()].filter((c) => dayOf(c.born) === dayOf(now) && !c.syn && c.born !== st.placed).length
  const next = st.placed ? level(st, d, now).next : 1
  const pend = [...new Set(st.added)].filter((z) => !st.rec.has(z) && d.byZ.has(z)).map((z) => d.byZ.get(z)!)
  const rest = d.words.filter((w) => w.lv > 0 && w.lv <= next && !st.rec.has(w.z) && !pend.includes(w)).sort((a, b) => freqF(b) * B(b.z) - freqF(a) * B(a.z))
  const neu = due.length < 60 ? [...pend, ...rest].slice(0, Math.max(0, set.newPerDay - intro)) : []
  const cap = Math.round(set.minutes * 1.4)
  const prob = new Set(problems(st).slice(0, 3).map((p) => p.z)), cr = charRecall(st, now)
  const sents = d.sents.map((s) => {
    const cs = [...strip(s.zh)], kn = cs.filter((c) => (cr.get(c) ?? 0) > 0.4).length / cs.length
    const age = Math.min(14, (now - (st.sentT.get(s.zh) ?? 0)) / DAY)
    return { s, v: kn * 3 + age * 0.4 + cs.filter((c) => prob.has(c)).length * 2 }
  }).sort((a, b) => b.v - a.v).slice(0, Math.max(3, Math.round(set.minutes / 3))).map((q) => q.s)
  // Neue Wörter gleichmäßig unter die fälligen mischen
  const cards = due.slice(0, cap), step = Math.max(2, Math.floor(cards.length / (neu.length + 1)))
  neu.forEach((w, i) => cards.splice(Math.min(cards.length, (i + 1) * step + i), 0, w))
  return { cards, due: due.length, neu: neu.length, sents }
}

export const BINS = [0, 0.35, 0.75, 1.25, 1.75, 2.5, 4]
export function calibration(st: St) {
  return BINS.slice(0, -1).map((lo, i) => {
    const q = st.calib.filter((p) => p.x >= lo && p.x < BINS[i + 1]), n = q.length
    if (n < 5) return null
    const x = q.reduce((a, p) => a + p.x, 0) / n, r = q.filter((p) => p.ok).length / n
    const m = curve(x, 1), sig = Math.sqrt(m * (1 - m) / n)
    return { x, r, n, m, sig }
  }).filter((p) => p !== null)
}

/** Höchstens zwei Grammatik-Tage in sieben Tagen; sie ersetzen dann das Tippen. */
export function gramDue(st: St, order: string[], now: number): string | null {
  const days = new Set(st.gramT.filter((t) => now - t < 7 * DAY).map(dayOf)); if (days.size >= 2 || days.has(dayOf(now))) return null
  const due = [...st.gram].filter(([, c]) => +c.due <= now).sort((a, b) => +a[1].due - +b[1].due)[0]
  return due?.[0] ?? order.find((g) => !st.gram.has(g)) ?? null
}
