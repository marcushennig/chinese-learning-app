// Prüft Comics, Chats und Testaufgaben auf ihr HSK-Level: Jedes Wort wird nachgezählt.
import type { Dict } from './core'
import type { Tok } from './text'

/** extra: erlaubte schwerere Wörter, namen: Eigennamen, die nicht zählen */
export type Ziel = { hsk: number; extra?: string[]; namen?: string[] }
export const MAX_EXTRA = 3
export type Wort = { z: string; n: number; lv: number; art: 'ok' | 'extra' | 'schwer' | 'ohne' }
export type Bericht = { woerter: Wort[]; verschieden: number; anteil: number; fehler: string[] }

/** Markiert alle Zeichen, die zu einem Eigennamen gehören. */
function imNamen(text: string, namen: string[]): boolean[] {
  const out = new Array<boolean>(text.length).fill(false)
  for (const n of namen)
    for (let i = n ? text.indexOf(n) : -1; i >= 0; i = text.indexOf(n, i + 1)) out.fill(true, i, i + n.length)
  return out
}
/**
 * Wörter, die nicht selbst in der HSK-Liste stehen, sich aber Teil für Teil daraus erklären.
 * Es zählt der schwerste Teil. Nur ergänzen, wenn sich die Bedeutung wirklich aus den Teilen ergibt.
 */
const TEILE: Record<string, string> = {
  没: '没有',
  回家: '回 家',
  汉语课: '汉语 课',
  明天见: '明天 见',
  开着: '开 着',
  开门: '开 门',
  关门: '关 门',
  开灯: '开 灯',
  关灯: '关 灯',
  唱歌: '唱 歌',
  写字: '写 字',
}
/** Stufe eines Worts, 0 ohne. Verdopplungen wie 看看 zählen wie das einfache Wort. */
export function stufe(z: string, d: Dict): number {
  const lv = (x: string) => d.byZ.get(x)?.lv ?? 0,
    c = [...z],
    teile = TEILE[z]?.split(' ').map(lv)
  if (lv(z)) return lv(z)
  if (teile) return teile.every(Boolean) ? Math.max(...teile) : 0
  return c.length === 2 && c[0] === c[1] ? lv(c[0]) : 0
}
/** Kleinste Stufe, mit der neun von zehn Wörtern eines Textes abgedeckt sind, null ab HSK 7 */
export function textStufe(toks: Tok[], d: Dict): number | null {
  const lv = toks
    .filter((t) => t.w)
    .map((t) => stufe(t.t, d) || Math.max(...[...t.t].map((c) => stufe(c, d) || 9)))
  for (let k = 1; k <= 6; k++) if (lv.length && lv.filter((x) => x <= k).length >= 0.9 * lv.length) return k
  return null
}
/** saetze: die schon zerlegten Sätze, siehe trenne() in comics.ts */
export function pruefe(saetze: Tok[][], d: Dict, { hsk, extra = [], namen = [] }: Ziel): Bericht {
  const zahl = new Map<string, number>()
  for (const toks of saetze) {
    const name = imNamen(toks.map((t) => t.t).join(''), namen)
    let p = 0
    for (const { t, w } of toks) {
      if (w && !name.slice(p, p + t.length).every(Boolean)) zahl.set(t, (zahl.get(t) ?? 0) + 1)
      p += t.length
    }
  }
  const woerter = [...zahl].map(([z, n]): Wort => {
    const lv = stufe(z, d)
    return { z, n, lv, art: lv && lv <= hsk ? 'ok' : extra.includes(z) ? 'extra' : lv ? 'schwer' : 'ohne' }
  })
  const alle = woerter.reduce((s, w) => s + w.n, 0),
    leicht = woerter.reduce((s, w) => s + (w.art === 'ok' ? w.n : 0), 0)
  return {
    woerter,
    verschieden: woerter.length,
    anteil: alle ? leicht / alle : 1,
    fehler: [
      ...(Number.isInteger(hsk) && hsk > 0 ? [] : ['Das Ziel-Level „hsk“ fehlt.']),
      ...(extra.length > MAX_EXTRA ? [`${extra.length} Wörter in „extra“, erlaubt sind ${MAX_EXTRA}.`] : []),
      ...extra.filter((z) => !zahl.has(z)).map((z) => `${z} steht in „extra“, kommt aber nicht vor.`),
      ...woerter.flatMap((w) =>
        w.art === 'schwer'
          ? [`${w.z} ist HSK ${w.lv}, Ziel ist HSK ${hsk}.`]
          : w.art === 'ohne'
            ? [`${w.z} hat keine HSK-Stufe und steht weder in „extra“ noch in „namen“.`]
            : [],
      ),
    ],
  }
}
