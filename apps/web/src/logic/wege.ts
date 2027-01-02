// Mitmach-Comics: welche Panels man sieht, je nach Entscheidung und ausgefüllten Blasen
import { align, strip } from './core'
import type { Blase, Folge, Panel } from './comics'

export const ENDE = 'ende'
export const panelId = (p: Panel, i: number) => p.id ?? String(i + 1)
/** Gewählte Antwort je Panel. Die Sprechblase heißt „Panel-Blase“. */
export type Gang = { wahl: Record<string, number>; voll: string[] }
export const START: Gang = { wahl: {}, voll: [] }
export const blasenId = (i: number, j: number) => `${i}-${j}`

/** Nummer des nächsten Panels, null am Ende, undefined bei einem unbekannten Ziel */
function folgt(f: Folge, i: number, ziel?: string): number | null | undefined {
  if (ziel === ENDE || (ziel === undefined && i + 1 >= f.panels.length)) return null
  if (ziel === undefined) return i + 1
  const k = f.panels.findIndex((p, q) => panelId(p, q) === ziel)
  return k < 0 ? undefined : k
}
/** Sichtbare Panels. halt: was als Nächstes zu tun ist. Ohne Mitmach-Elemente sind es alle, in der Reihenfolge. */
export function weg(f: Folge, g: Gang): { panels: number[]; halt: 'ende' | 'wahl' | 'luecke' } {
  const panels: number[] = []
  let i: number | null | undefined = f.panels.length ? 0 : null
  while (i !== null && i !== undefined && !panels.includes(i)) {
    const p: Panel = f.panels[i],
      hier = i
    panels.push(i)
    if (p.blasen.some((b, j) => b.luecke && !g.voll.includes(blasenId(hier, j))))
      return { panels, halt: 'luecke' }
    if (p.wahl) {
      const a = p.wahl[g.wahl[panelId(p, i)] ?? -1]
      if (!a) return { panels, halt: 'wahl' }
      i = folgt(f, i, a.ziel)
    } else i = folgt(f, i, p.weiter)
  }
  return { panels, halt: 'ende' }
}
/** Andere Antwort an der letzten Gabelung, die noch nicht gelesen wurde. gelesen: Wege als Text */
export const spur = (f: Folge, g: Gang) =>
  weg(f, g)
    .panels.filter((i) => f.panels[i].wahl)
    .map((i) => `${panelId(f.panels[i], i)}=${g.wahl[panelId(f.panels[i], i)]}`)
    .join(',')
export function andererWeg(f: Folge, g: Gang, gelesen: string[]): Gang | null {
  const gabeln = weg(f, g).panels.filter((i) => f.panels[i].wahl)
  for (let n = gabeln.length - 1; n >= 0; n--) {
    const wahl = Object.fromEntries(
      gabeln.slice(0, n).map((i) => [panelId(f.panels[i], i), g.wahl[panelId(f.panels[i], i)]]),
    )
    const id = panelId(f.panels[gabeln[n]], gabeln[n]),
      vorn = Object.entries(wahl).map(([k, v]) => `${k}=${v}`)
    for (const k of f.panels[gabeln[n]].wahl!.keys()) {
      const neu = [...vorn, `${id}=${k}`].join(',')
      if (!gelesen.some((s) => s === neu || s.startsWith(`${neu},`)))
        return { voll: g.voll, wahl: { ...wahl, [id]: k } }
    }
  }
  return null
}
/** Jeder Weg muss enden, und jedes Panel muss erreichbar sein. */
export function pruefeWege(f: Folge): string[] {
  const fehler: string[] = [],
    ids = f.panels.map(panelId),
    erreicht = new Set<number>()
  if (new Set(ids).size !== ids.length) fehler.push('Zwei Panels haben dieselbe ID.')
  const geh = (i: number, vorher: number[]) => {
    if (vorher.includes(i)) return void fehler.push(`Panel ${ids[i]} führt im Kreis.`)
    erreicht.add(i)
    const p = f.panels[i]
    if (p.wahl && p.wahl.length !== 2) fehler.push(`Panel ${ids[i]} braucht genau zwei Antworten.`)
    for (const ziel of p.wahl ? p.wahl.map((a) => a.ziel) : [p.weiter]) {
      const n = folgt(f, i, ziel)
      if (n === undefined) fehler.push(`Panel ${ids[i]}: Ziel ${ziel} gibt es nicht.`)
      else if (n !== null) geh(n, [...vorher, i])
    }
  }
  if (f.panels.length) geh(0, [])
  ids.forEach((id, i) => erreicht.has(i) || fehler.push(`Panel ${id} ist nicht erreichbar.`))
  return [...new Set(fehler)]
}

/** Vergleicht die Eingabe mit allen richtigen Sätzen und nimmt den ähnlichsten. falsch: Stellen im Satz */
export function vergleiche(b: Blase, eingabe: string) {
  const got = strip(eingabe),
    alle = [b.zeilen.join(''), ...(b.luecke ?? [])].map((satz) => {
      const want = [...strip(satz)],
        g = align(want.join(''), got),
        falsch = want.flatMap((c, i) => (g[i] === c ? [] : [i]))
      return { satz, zeichen: want, falsch, zuviel: Math.max(0, [...got].length - want.length) }
    }),
    best = alle.reduce((a, x) => (x.falsch.length + x.zuviel < a.falsch.length + a.zuviel ? x : a))
  return { ...best, ok: !best.falsch.length && !best.zuviel }
}
/** Nach so vielen Versuchen steht die Lösung da. */
export const VERSUCHE = 2
