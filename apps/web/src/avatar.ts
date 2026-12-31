// Profilbild: ein Tier oder ein eigenes Foto. Es gehört zum Lernstand, nicht zum Microsoft-Konto.
export const AVATARS: [string, string, string][] = [
  ['🐼', 'Panda', '#CFE3D4'],
  ['🐯', 'Tiger', '#FFE0B0'],
  ['🐲', 'Drache', '#BFE5DC'],
  ['🐰', 'Hase', '#F6D3DC'],
  ['🐵', 'Affe', '#EAD7C2'],
  ['🐱', 'Katze', '#FCE9A9'],
  ['🐶', 'Hund', '#D9DDF5'],
  ['🦊', 'Fuchs', '#FFD2BA'],
  ['🦉', 'Eule', '#DCD3EC'],
  ['🐸', 'Frosch', '#D3EBB4'],
  ['🐧', 'Pinguin', '#C5E1F4'],
  ['🐢', 'Schildkröte', '#C9E8C6'],
]
/** Ein Ereignis darf auf dem Server höchstens 28.000 Zeichen haben. */
export const MAX = 24000
export const isPhoto = (s: string) => s.startsWith('data:')
/** Leer heißt: kein Bild. Fotos nur als eingebettetes JPEG, damit nie eine fremde Adresse geladen wird. */
export const isAvatar = (s: unknown): s is string =>
  typeof s === 'string' &&
  (s === '' ||
    AVATARS.some(([a]) => a === s) ||
    (s.length <= MAX && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(s)))

export type Crop = { x: number; y: number; zoom: number } // x, y: Mitte des Ausschnitts, 0 bis 1
/** Quadratischer Ausschnitt in Bildpunkten, ragt nie über den Rand. */
export function area(w: number, h: number, c: Crop) {
  const s = Math.min(w, h) / Math.max(1, c.zoom),
    at = (v: number, max: number) => Math.min(max - s, Math.max(0, v * max - s / 2))
  return { x: at(c.x, w), y: at(c.y, h), s }
}
export function paint(cv: HTMLCanvasElement, img: ImageBitmap, c: Crop) {
  const g = cv.getContext('2d')!,
    a = area(img.width, img.height, c)
  g.imageSmoothingQuality = 'high'
  g.fillStyle = '#fff'
  g.fillRect(0, 0, cv.width, cv.height)
  g.drawImage(img, a.x, a.y, a.s, a.s, 0, 0, cv.width, cv.height)
}
/** Verkleinert auf dem Gerät. Das neue Bild enthält weder Aufnahmeort noch andere Angaben der Kamera. */
export function shrink(img: ImageBitmap, c: Crop) {
  for (const [size, q] of [
    [224, 0.82],
    [192, 0.75],
    [160, 0.65],
    [128, 0.5],
  ]) {
    const cv = document.createElement('canvas')
    cv.width = cv.height = size
    paint(cv, img, c)
    const s = cv.toDataURL('image/jpeg', q)
    if (isAvatar(s)) return s
  }
  throw new Error('Das Foto lässt sich nicht verkleinern.')
}
