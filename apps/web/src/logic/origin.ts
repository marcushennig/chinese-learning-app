import raw from '../data/chars.json'

// b Bild, s Sinn aus Teilen, k Bedeutung und Klang, m heutige Form mit Merkhilfe, t nur zerlegt
type Art = 'b' | 's' | 'k' | 'm' | 't'
const data = raw as unknown as {
  c: Record<string, [art: Art, teile: string, text: string, klang?: 0 | 1 | 2]>
  p: Record<string, [name: string, py: string, zeigen?: string]>
}
export const ART: Record<Art, string> = {
  b: 'Bildzeichen',
  s: 'Sinn aus Teilen',
  k: 'Bedeutung und Klang',
  m: 'Heutige Form, mit Merkhilfe',
  t: 'Bausteine',
}
export type Part = { z: string; name: string; py: string; role: 'Bedeutung' | 'Klang' | 'Teil' }
export type Root = { art: Art; parts: Part[]; text: string }

const nm = (z: string, x: string) => (x ? `${z} (${x})` : z)

/** Erklärung eines Zeichens aus seinen Bausteinen, auf Deutsch */
export function root(z: string): Root | undefined {
  const r = Object.hasOwn(data.c, z) ? data.c[z] : undefined
  if (!r) return
  const [art, teile, text, klang] = r
  const parts = [...teile].map((c, i): Part => {
    const [name, py, zeigen] = data.p[c]
    return { z: zeigen ?? c, name, py, role: art !== 'k' ? 'Teil' : i ? 'Klang' : 'Bedeutung' }
  })
  if (art !== 'k') return { art, parts, text }
  const [s, p] = parts
  const auto =
    `${nm(s.z, s.name)} gibt die Bedeutung` +
    (p ? `, ${nm(p.z, p.py)} den Klang.` : '.') +
    (klang === 0 ? ' Heute klingt es nur noch entfernt ähnlich.' : '')
  return { art, parts, text: text ? `${auto} ${text}` : auto }
}
