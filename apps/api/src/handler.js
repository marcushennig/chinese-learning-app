// Abgleich: Antworten werden nur angehängt, nie geändert oder gelöscht. Ausnahme: ersetzte Profilfotos.
import { setsPicture, valid } from './events.js'

export const PAGE = 1000
const OVERLAP = 5 * 60 * 1000 // fängt Uhrenabweichung und parallele Schreibvorgänge ab
export function principal(header) {
  if (!header) return null
  try {
    const p = JSON.parse(Buffer.from(header, 'base64').toString('utf8'))
    return /^[\w.@-]{1,128}$/.test(p?.userId ?? '') &&
      Array.isArray(p.userRoles) &&
      p.userRoles.includes('learner')
      ? p.userId
      : null
  } catch {
    return null
  }
}
/** store: { add(userId, events, st), list(userId, since, limit) } */
export async function handle({ header, body, store, now = Date.now() }) {
  const user = principal(header)
  if (!user) return { status: 403, jsonBody: { error: 'Kein Zugriff' } }
  if (body?.expectedUser !== user)
    return { status: 409, jsonBody: { error: 'Das angemeldete Konto hat sich geändert. Bitte neu laden.' } }
  const events = body?.events ?? [],
    since = body?.since ?? 0
  if (!Array.isArray(events) || events.length > 500 || !Number.isFinite(since))
    return { status: 400, jsonBody: { error: 'Ungültige Daten' } }
  // Ein fehlerhafter Eintrag hält den Rest nicht auf. Die App erfährt, was nicht gespeichert wurde.
  const good = events.filter(valid),
    rejected = events.filter((e) => !valid(e)).map((e) => String(e?.id ?? ''))
  // Dieselbe ID darf in einer Sendung nur einmal vorkommen, sonst lehnt der Speicher das ganze Paket ab.
  const once = [...new Map(good.map((e) => [e.id, e])).values()]
  if (once.length) await store.add(user, once, now)
  // Ein neues oder entferntes Profilbild löscht die früheren Fotos auch aus dem Speicher.
  if (once.some(setsPicture)) await store.scrub?.(user)
  const rows = await store.list(user, since, PAGE),
    more = rows.length === PAGE,
    last = rows.at(-1)?.st ?? since
  // Bei einer vollen Seite muss der Zeiger vorrücken, sonst käme dieselbe Seite wieder.
  return {
    status: 200,
    jsonBody: {
      events: rows.map((r) => r.e),
      cursor: more ? Math.max(last, since + 1) : Math.max(since, Math.min(last, now - OVERLAP)),
      more,
      rejected,
    },
  }
}
