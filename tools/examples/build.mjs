// Wählt für jedes Wort bis zu drei Beispielsätze, vom leichten zum schweren.
// Aufruf in apps/web: node ../../tools/examples/build.mjs <pairs.tsv>
// Ergebnis: public/examples.csv. Eigene Sätze stehen in eigene.txt (Wort|Satz|Deutsch) und gehen vor.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
const { createServer } = await import(
  pathToFileURL(createRequire(process.cwd() + '/package.json').resolve('vite')).href
)
const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' })
const { makeDict, strip, plain } = await vite.ssrLoadModule('/src/logic/core.ts')
const { segment, look, parseLex, fixPy } = await vite.ssrLoadModule('/src/logic/text.ts')
const { extraSentences } = await vite.ssrLoadModule('/src/logic/sentences.ts')
const d = makeDict(JSON.parse(readFileSync('src/data/dict.json', 'utf8')))
const lex = parseLex(readFileSync('public/lex.csv', 'utf8'))
const here = new URL('.', import.meta.url)

// Eigennamen aus Umschriften und Themen, die auf Lernkarten nichts zu suchen haben
const NAMES = /汤姆|玛丽|玛莉|约翰|太郎|玛丽亚|杰克|吉姆|鲍勃|露西|麦克|迈克|比尔|安妮|爱丽丝|贝蒂|南希|凯特|艾米|彼得|乔治|保罗|大卫|简的|肯是|琼斯|史密斯|田中|布朗|本田|直美|京子|惠子|由美|雅尼|派翠莎|杰森|露丝|艾伦|海伦|丽莎|罗伯特|威廉|布什|希特勒|纳粹/
const BAD = /\b(sex\w*|fick\w*|scheiß\w*|scheiss\w*|arsch\w*|hure\w*|nutte\w*|porno\w*|penis\w*|vagina\w*|brüste\w*|nackt\w*|vergewaltig\w*|mord\w*|ermord\w*|getötet|töte\w*|umbring\w*|umgebracht|selbstmord\w*|erschoss\w*|erschieß\w*|hinricht\w*|nazi\w*|hitler\w*|terror\w*|bombe\w*|leiche\w*|idiot\w*|schlampe\w*|dummkopf|verdammt\w*|droge\w*|heroin|kokain|krieg\w*|massaker\w*|juden?|islam\w*|tibet\w*|taiwan\w*|präsident\w*|schwul\w*|lesb\w*|jungfrau|bordell\w*|prostitu\w*|abtreib\w*|folter\w*|kondom\w*|fett|hässlich\w*)\b/i

const pool = []
const add = (zh, de, src, own, py) => {
  const toks = segment(zh, d, lex)
  const words = toks.filter((t) => t.w)
  if (!words.length) return
  let ok = true, lvs = 0
  const pyw = fixPy(toks.map((t) => [t.t, t.w ? look(t.t, d, lex).py : '']))
  let i = 0
  const syl = py?.split(' ')
  toks.forEach((t, k) => {
    const n = [...t.t].length
    if (t.w) {
      const w = d.byZ.get(t.t)
      if (!w && !lex.has(t.t)) ok = false
      if (/^[A-ZÄÖÜ]/.test(look(t.t, d, lex).py) && !w) lvs += 6
      lvs += w ? Math.max(0, w.lv - 1) : 6
      // Weicht die Aussprache im Zusammenhang von der im Wörterbuch ab, ist der Satz als Beispiel riskant
      if (syl && [...t.t].length === 1) {
        const a = pyw[k][1].toLowerCase(), b = (syl[i] ?? '').toLowerCase()
        if (plain(a) !== plain(b)) ok = false
      }
    }
    i += n
  })
  if (!ok && !own) return
  const len = [...strip(zh)].length
  pool.push({ zh, de, src, own, len, diff: len + 0.7 * lvs, words: new Set(words.map((t) => t.t)), used: 0, via: 0 })
  return pool.at(-1)
}
const own = new Map()
if (existsSync(new URL('eigene.txt', here)))
  for (const l of readFileSync(new URL('eigene.txt', here), 'utf8').split('\n')) {
    if (!l || l[0] === '#') continue
    const [z, zh, de] = l.split('|')
    const e = add(zh, de, 'e', true)
    if (!e.words.has(z)) console.log('Worttrennung passt nicht:', z, zh, [...e.words].join('/'))
    e.words.add(z)
    own.set(z, [...(own.get(z) ?? []), e])
  }
for (const s of [...d.sents, ...extraSentences(d)]) add(s.zh, s.de, 'e', true)
let raw = 0
for (const l of readFileSync(process.argv[2], 'utf8').split('\n')) {
  const [z, zh, g, de, via, py] = l.split('\t')
  if (!de || NAMES.test(zh) || BAD.test(de) || /\b(Tom|Maria|Mary|John)\b/.test(de)) continue
  raw++
  const e = add(zh, de, `${z}-${g}`, false, py)
  if (e) e.via = +via
}
const by = new Map()
for (const e of pool) for (const w of e.words) by.set(w, [...(by.get(w) ?? []), e])

// Trauriges nur, wenn das Wort selbst davon handelt
const SAD = /\b(tot|tote[nrs]?|tod\w*|starb\w*|sterb\w*|gestorben|krebs\w*|schwarz bin|unfall\w*|gefängnis\w*|ohrfeige\w*|alkohol\w*|betrunken\w*)\b/i
const GOAL = [6, 12, 19]
const pick = (w) => {
  const all = (by.get(w.z) ?? []).filter((e) => strip(e.zh) !== w.z && e.len >= Math.min(3, [...w.z].length + 1))
  const out = []
  const cost = (e, k) =>
    Math.abs(e.diff - GOAL[k]) + e.via * 1.5 + e.used * 0.25 + (SAD.test(e.de) ? 5 : 0) - (e.own ? 2 : 0) - (own.get(w.z)?.includes(e) ? 50 : 0) +
    // Kein Beispiel soll fast nur aus denselben Wörtern bestehen wie das vorige
    out.reduce((s, o) => s + 6 * ([...e.words].filter((x) => x !== w.z && o.words.has(x)).length / Math.max(1, e.words.size - 1)), 0)
  for (let k = 0; k < 3; k++) {
    const last = out.at(-1)
    const c = all.filter((e) => !out.includes(e) && (!last || (e.diff >= last.diff + 2 && e.len > last.len)))
    if (!c.length) break
    // Leicht genug bleiben, damit danach noch schwerere übrig sind
    c.sort((a, b) => cost(a, k) - cost(b, k))
    out.push(c[0])
  }
  // Zu wenige mit klarem Abstand: auffüllen und nach Schwierigkeit ordnen
  const rest = all.filter((e) => !out.includes(e)).sort((a, b) => cost(a, 1) - cost(b, 1))
  while (out.length < 3 && rest.length) out.push(rest.shift())
  out.forEach((e) => e.used++)
  return out.sort((a, b) => a.diff - b.diff)
}
const lines = new Map(), index = [], stat = {}, gaps = []
for (const w of [...d.words].sort((a, b) => a.lv - b.lv || a.fr - b.fr)) {
  const p = pick(w)
  const s = (stat[w.lv] ??= [0, 0, 0, 0])
  s[p.length]++
  if (w.lv <= 4 && p.length < 3) gaps.push(`${w.lv}\t${w.z}\t${w.py}\t${w.de}\t${p.map((e) => e.zh).join(' | ')}`)
  if (p.length) index.push(`${w.z}\t${p.map((e) => (lines.has(e) ? 0 : lines.set(e, lines.size), lines.get(e))).join(',')}`)
}
writeFileSync('public/examples.csv', [...[...lines.keys()].map((e) => `${e.zh}\t${e.de}\t${e.src === 'e' ? '' : e.src.split('-')[0]}`), '', ...index].join('\n') + '\n')
if (process.argv[3]) writeFileSync(process.argv[3], gaps.join('\n'))
console.log(raw, 'Satzpaare geprüft,', pool.length, 'brauchbar,', lines.size, 'verwendet')
console.log('Wörter je Stufe mit 0/1/2/3 Beispielen:', stat)
await vite.close()
