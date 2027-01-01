// Strichfolge: Daten aus Make Me a Hanzi, in Paketen zu je rund 30 Zeichen. Raster 1024, y zeigt nach oben ab -124.
export type P = [number, number]
export type Glyph = { s: string[]; m: P[][] } // Umriss und Mittellinie je Strich
export const PACKS = 100
export const packOf = (z: string) => z.codePointAt(0)! % PACKS
const packs = new Map<number, Promise<Record<string, Glyph>>>()
export async function glyph(z: string): Promise<Glyph | null> {
  const n = packOf(z)
  let p = packs.get(n)
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}strokes/${n}.json`).then((r) => {
      if (!r.ok) throw new Error('Strichfolge fehlt')
      return r.json() as Promise<Record<string, Glyph>>
    })
    p.catch(() => packs.delete(n))
    packs.set(n, p)
  }
  return (await p)[z] ?? null
}
const dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1])
export const length = (l: P[]) => l.slice(1).reduce((s, p, i) => s + dist(l[i], p), 0)
/** n Punkte in gleichem Abstand entlang der Linie */
export function even(l: P[], n = 16): P[] {
  const all = length(l),
    out: P[] = [l[0]]
  let i = 1,
    a = l[0],
    left = all / (n - 1)
  while (out.length < n - 1 && i < l.length) {
    const d = dist(a, l[i])
    if (d >= left && d > 0) {
      const t = left / d
      a = [a[0] + (l[i][0] - a[0]) * t, a[1] + (l[i][1] - a[1]) * t]
      out.push(a)
      left = all / (n - 1)
    } else {
      left -= d
      a = l[i++]
    }
  }
  while (out.length < n) out.push(l.at(-1)!)
  return out
}
/** Passt der gezeichnete Strich? Lage und Richtung zählen, kleine Ungenauigkeiten nicht. */
export function fits(drawn: P[], want: P[], tol = 170) {
  if (drawn.length < 2 || length(drawn) < length(want) * 0.4) return false
  const a = even(drawn),
    b = even(want),
    mean = (x: P[]) => x.reduce((s, p, i) => s + dist(p, b[i]), 0) / b.length
  return mean(a) < tol && mean(a) <= mean([...a].reverse())
}
