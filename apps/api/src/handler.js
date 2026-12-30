// Abgleich: Antworten werden nur angehängt, nie geändert oder gelöscht.
export const PAGE = 1000
const OVERLAP = 5 * 60 * 1000 // fängt Uhrenabweichung und parallele Schreibvorgänge ab
const KINDS = new Set(['place', 'done', 'rev', 'typ', 'add', 'know', 'text', 'read', 'del', 'split', 'gram', 'set'])

export function principal(header) {
  if (!header) return null
  try {
    const p = JSON.parse(Buffer.from(header, 'base64').toString('utf8'))
    return /^[\w.@-]{1,128}$/.test(p?.userId ?? '') && Array.isArray(p.userRoles) && p.userRoles.includes('learner') ? p.userId : null
  } catch { return null }
}
export const valid = (e) => !!e && typeof e.id === 'string' && e.id.length > 0 && e.id.length <= 64 && !/[/\\?#]/.test(e.id)
  && Number.isFinite(e.t) && KINDS.has(e.k) && JSON.stringify(e).length < (e.k === 'text' ? 28000 : 2000)

/** store: { add(userId, events, st), list(userId, since, limit) } */
export async function handle({ header, body, store, now = Date.now() }) {
  const user = principal(header)
  if (!user) return { status: 403, jsonBody: { error: 'Kein Zugriff' } }
  if (body?.expectedUser !== user) return { status: 409, jsonBody: { error: 'Das angemeldete Konto hat sich geändert. Bitte neu laden.' } }
  const events = body?.events ?? [], since = body?.since ?? 0
  if (!Array.isArray(events) || events.length > 500 || !Number.isFinite(since) || !events.every(valid)) return { status: 400, jsonBody: { error: 'Ungültige Daten' } }
  // Dieselbe ID darf in einer Sendung nur einmal vorkommen, sonst lehnt der Speicher das ganze Paket ab.
  const once = [...new Map(events.map((e) => [e.id, e])).values()]
  if (once.length) await store.add(user, once, now)
  const rows = await store.list(user, since, PAGE), more = rows.length === PAGE, last = rows.at(-1)?.st ?? since
  // Bei einer vollen Seite muss der Zeiger vorrücken, sonst käme dieselbe Seite wieder.
  return { status: 200, jsonBody: { events: rows.map((r) => r.e), cursor: more ? Math.max(last, since + 1) : Math.max(since, Math.min(last, now - OVERLAP)), more } }
}
