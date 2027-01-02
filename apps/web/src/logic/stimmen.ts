// Eingesprochene Sprechblasen: Kennung und Dateiformat
import { satz, type Folge } from './comics'

/** k: Folge, Stelle und Satz. Ändert sich der Satz, passt die alte Aufnahme nicht mehr. c: Folge */
export type Stimme = { k: string; c: string; type: string; data: ArrayBuffer; t: number }
export const MAX_MS = 15000
export const MAX_BYTES = 1_000_000
export const MAX_ZAHL = 2000
const ART = /^audio\/[\w.+-]{1,40}(;[\w=.,+" -]{0,80})?$/
export const kennung = (f: Pick<Folge, 'id'>, stelle: string, text: string) => `${f.id}/${stelle}/${text}`
/** Alle Sprechblasen einer Folge in Lesereihenfolge */
export const blasen = (f: Folge) =>
  f.panels.flatMap((p, i) =>
    p.blasen.map((b, j) => ({ k: kennung(f, `${i}-${j}`, satz(b)), panel: p, blase: b, nr: i })),
  )

const b64 = (b: ArrayBuffer) => {
  const u = new Uint8Array(b)
  let s = ''
  for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192))
  return btoa(s)
}
export const datei = (list: Stimme[]) =>
  JSON.stringify({
    app: 'hanzi-stimmen',
    version: 1,
    list: list.map(({ data, ...x }) => ({ ...x, data: b64(data) })),
  })
/** Liest eine Datei mit Aufnahmen. Fehlerhafte Einträge werden gezählt und ausgelassen. */
export function lies(text: string): { gut: Stimme[]; schlecht: number } {
  let j: { app?: unknown; version?: unknown; list?: unknown }
  try {
    j = JSON.parse(text)
  } catch {
    throw new Error('Das ist keine Datei mit Aufnahmen.')
  }
  if (j?.app !== 'hanzi-stimmen' || j.version !== 1 || !Array.isArray(j.list))
    throw new Error('Das ist keine Datei mit Aufnahmen.')
  if (j.list.length > MAX_ZAHL) throw new Error('Die Datei enthält zu viele Aufnahmen.')
  const gut: Stimme[] = []
  for (const x of j.list as Partial<Record<keyof Stimme, unknown>>[]) {
    const { k, c, type, t, data } = x ?? {}
    if (
      typeof k !== 'string' ||
      typeof c !== 'string' ||
      !c ||
      k.length > 400 ||
      !k.startsWith(`${c}/`) ||
      typeof type !== 'string' ||
      !ART.test(type) ||
      !Number.isFinite(t) ||
      typeof data !== 'string' ||
      !data ||
      data.length > MAX_BYTES * 1.4
    )
      continue
    try {
      const u = Uint8Array.from(atob(data), (q) => q.charCodeAt(0))
      if (u.length <= MAX_BYTES) gut.push({ k, c, type, t: t as number, data: u.buffer })
    } catch {
      /* kein Base64 */
    }
  }
  return { gut, schlecht: j.list.length - gut.length }
}
export const groesse = (n: number) =>
  n < 1000
    ? `${n} Byte`
    : n < 1e6
      ? `${Math.round(n / 1000)} KB`
      : `${(n / 1e6).toFixed(1).replace('.', ',')} MB`
