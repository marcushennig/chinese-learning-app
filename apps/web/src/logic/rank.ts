// Rangliste: Werte, die ein Teilnehmer teilt, und ihre Reihenfolge.
import { isAvatar } from './avatar'
import { charRecall, dayOf, level, type Dict, type St } from './core'

export type By = 'n' | 'chars' | 'hsk'
export type RankRow = {
  name: string
  ava: string
  week: number // Montag der Woche, zu der n gehört
  n: number // Antworten in dieser Woche
  chars: number // sichere Zeichen
  hsk: number
  days?: number // Lerntage in dieser Woche
  me?: boolean
}
export const NAME = 24
/** Kennung eines Fotos aus seinem Inhalt, wie auf dem Server */
export async function picId(s: string) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(h)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 16)
}
export const monday = (day: number) => day - ((day + 3) % 7) // Tag 0 war ein Donnerstag

export function score(st: St, d: Dict, now: number): Omit<RankRow, 'name' | 'ava'> {
  const week = monday(dayOf(now))
  let n = 0,
    days = 0
  for (const [day, k] of st.days)
    if (day >= week && day < week + 7) {
      n += k
      days++
    }
  return {
    week,
    n,
    days,
    chars: [...charRecall(st, now).values()].filter((r) => r >= 0.8).length,
    // Abgerundet wie überall in der App
    hsk: Math.floor(level(st, d, now).score * 10 + 1e-9) / 10,
  }
}
/** Bester zuerst, bei Gleichstand derselbe Platz. Antworten einer früheren Woche zählen nicht. */
export function places(list: RankRow[], by: By, now: number) {
  const week = monday(dayOf(now)),
    rows = list
      .map((r) => ({ ...r, ava: isAvatar(r.ava) ? r.ava : '', v: by === 'n' && r.week < week ? 0 : r[by] }))
      .sort((a, b) => b.v - a.v || a.name.localeCompare(b.name, 'de'))
  return rows.map((r) => ({ ...r, place: 1 + rows.filter((x) => x.v > r.v).length }))
}

/** Gemeinsames Wochenziel: vier Lerntage je Person. Es zählen Tage, nicht Antworten, damit Anfänger gleich viel beitragen. */
export const EACH = 4
export function team(list: RankRow[], now: number) {
  const week = monday(dayOf(now)),
    here = list.filter((r) => r.week >= week - 7) // wer pausiert, hält die anderen nicht auf
  return {
    have: here.reduce((n, r) => n + (r.week >= week ? Math.min(5, r.days ?? 0) : 0), 0),
    goal: EACH * here.length,
  }
}
