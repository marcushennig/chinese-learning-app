// Zusätzliche Hörsätze aus Grammatikbeispielen und Geschichten.
import { strip, type Dict, type Sent } from './core'
import { LESSONS, rich, toks } from '../content/lessons'
import { STORIES } from '../content/stories'
import { look, segment } from './text'

const HAN = /^[\u4e00-\u9fff]+$/
const MIN = 3,
  MAX = 14
/** Nur kurze Sätze, in denen jedes Zeichen eine bekannte Aussprache hat. */
const fits = (s: Sent) => {
  const n = [...strip(s.zh)].length
  return (
    n >= MIN &&
    n <= MAX &&
    s.toks.every(([z, py]) => (py ? HAN.test(z) && !py.includes('?') : strip(z) === ''))
  )
}
export function extraSentences(d: Dict): Sent[] {
  const seen = new Set(d.sents.map((s) => strip(s.zh))),
    out: Sent[] = []
  const add = (s: Sent) => {
    const k = strip(s.zh)
    if (!fits(s) || seen.has(k)) return
    seen.add(k)
    out.push(s)
  }
  for (const l of LESSONS)
    for (const [zh, de] of l.exs) {
      const t = toks(zh).flatMap((x): [string, string][] => (x.e ? [[x.z, x.y], [x.e, '']] : [[x.z, x.y]])) // prettier-ignore
      add({
        zh: t.map((x) => x[0]).join(''),
        toks: t,
        de: rich(de)
          .map((x) => (typeof x === 'string' ? x : x[1]))
          .join(''),
      })
    }
  for (const s of STORIES)
    s.zh.forEach((zh, i) =>
      add({ zh, toks: segment(zh, d).map((k) => [k.t, k.w ? look(k.t, d).py : '']), de: s.de[i] }),
    )
  return out
}
