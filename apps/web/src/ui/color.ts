// Button-Farbe: aus einer frei gewählten Farbe entstehen lesbare Schrift und ein passender Akzent.
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const lum = (c: number[]) => {
  const [r, g, b] = c.map((v) => {
    v /= 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a: string, b: string) => {
  const x = lum(rgb(a)),
    y = lum(rgb(b))
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
const mix = (a: string, b: string, t: number) => {
  const x = rgb(a),
    y = rgb(b)
  return (
    '#' +
    x
      .map((v, i) =>
        Math.round(v + (y[i] - v) * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}
export const isHex = (h: unknown): h is string => typeof h === 'string' && /^#[0-9a-f]{6}$/i.test(h)
/** Schrift auf der Farbe: dunkel oder weiß, je nachdem, was besser lesbar ist. */
export const ink = (h: string) => (contrast(h, '#14100A') >= contrast(h, '#FFFFFF') ? '#14100A' : '#FFFFFF')
/** Akzent für Symbole und Links: wird so weit aufgehellt oder abgedunkelt, bis er auf dem Hintergrund lesbar ist. */
export function accent(h: string, dark: boolean) {
  const bg = dark ? '#192227' : '#F3F6F6',
    to = dark ? '#FFFFFF' : '#000000'
  for (let t = 0; t <= 1; t += 0.05) {
    const c = mix(h, to, t)
    if (contrast(c, bg) >= 4.6) return c
  }
  return to
}
/** Vier Stufen der gewählten Farbe für die Bewertung: hell = nicht gewusst, dunkel = gut gewusst. */
export const shades = (h: string) => {
  // Fast weiß oder fast schwarz: etwas zur Mitte rücken, sonst fallen Stufen zusammen
  const c =
    contrast(h, '#FFFFFF') < 1.3
      ? mix(h, '#000000', 0.2)
      : contrast(h, '#000000') < 1.5
        ? mix(h, '#FFFFFF', 0.25)
        : h
  return [mix(c, '#FFFFFF', 0.7), mix(c, '#FFFFFF', 0.35), c, mix(c, '#000000', 0.5)]
}
export const COLORS: [string, string][] = [
  ['#F2B84B', 'Bernstein'],
  ['#FF8A65', 'Koralle'],
  ['#F2789F', 'Rosa'],
  ['#A78BFA', 'Violett'],
  ['#5B9DFF', 'Blau'],
  ['#3DC1D3', 'Türkis'],
  ['#4CC38A', 'Jade'],
  ['#C9D1D6', 'Silber'],
]
