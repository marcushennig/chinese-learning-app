// Rangliste: nur wer mitmacht, steht darin und sieht sie. Nutzer-IDs und Mailadressen verlassen den Server nicht.
import { createHash } from 'node:crypto'
import { principal } from './handler.js'

const DAY = 86400000
/** Wer so lange nicht da war, wird nicht mehr angezeigt. */
export const STALE = 60 * DAY
const int = (x, max) => Number.isInteger(x) && x >= 0 && x <= max
const pic = (s) =>
  typeof s === 'string' &&
  (s.length <= 8 || (s.length <= 24000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(s)))
const clean = (m) => {
  if (!m || typeof m !== 'object' || typeof m.name !== 'string') return null
  const name = m.name
    .replace(/[\p{C}\s]+/gu, ' ')
    .trim()
    .slice(0, 24)
  if (!name || !pic(m.ava) || !int(m.week, 1e6) || !int(m.n, 1e5) || !int(m.chars, 1e4)) return null
  if (!Number.isFinite(m.hsk) || m.hsk < 0 || m.hsk > 7) return null
  const days = int(m.days, 7) ? m.days : 0 // Lerntage der Woche, fehlt bei älteren Fassungen
  return { name, ava: m.ava, week: m.week, n: m.n, chars: m.chars, hsk: m.hsk, days }
}
const photo = (s) => s.startsWith('data:')
/** Kennung eines Fotos aus seinem Inhalt. Die App rechnet sie genauso aus. */
export const picId = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16)
/**
 * body.me: eigener Stand, null meldet ab. Statt eines bekannten Fotos genügt me.pic mit seiner Kennung.
 * body.pics: Kennungen der Fotos, die die App schon hat. Fehlt das Feld, kommen wie früher alle Fotos mit.
 * store: { getRank(user), setRank(user, row, at), dropRank(user), ranks() }
 */
export async function rank({ header, body, store, now = Date.now() }) {
  const user = principal(header)
  if (!user) return { status: 403, jsonBody: { error: 'Kein Zugriff' } }
  if (body?.expectedUser !== user)
    return { status: 409, jsonBody: { error: 'Das angemeldete Konto hat sich geändert. Bitte neu laden.' } }
  if (body.me === null) {
    await store.dropRank(user)
    return { status: 200, jsonBody: { list: [] } }
  }
  let given = body.me
  if (given && typeof given === 'object' && typeof given.pic === 'string' && given.ava === undefined) {
    const old = await store.getRank(user)
    if (!old || !photo(old.ava) || picId(old.ava) !== given.pic)
      return { status: 200, jsonBody: { list: [], need: true } }
    given = { ...given, ava: old.ava }
  }
  const me = clean(given)
  if (!me) return { status: 400, jsonBody: { error: 'Ungültige Daten' } }
  await store.setRank(user, me, now)
  if (body.list === false) return { status: 200, jsonBody: { list: [] } }
  const list = (await store.ranks())
    .filter((r) => now - r.at < STALE)
    .map((r) => {
      const row = { ...r.row, me: r.user === user }
      if (!Array.isArray(body.pics) || !photo(row.ava)) return row
      const pic = picId(row.ava)
      return body.pics.includes(pic) ? { ...row, pic, ava: '' } : { ...row, pic }
    })
  return { status: 200, jsonBody: { list } }
}
