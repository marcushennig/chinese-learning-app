// Hält Wörterbuch und Lernstand getrennt je App und angemeldetem Konto.
import { usable } from '../../api/src/events.js'
import { readSession } from '../../web/src/services/account'
import { extend, makeDict, replay, type Dict, type Ev, type St } from '../../web/src/logic/core'
import { look, parseLex, segment, status, type Lex } from '../../web/src/logic/text'
declare const chrome: any

type Data = { d: Dict; lex: Lex; evs: Ev[]; st: St }
type Profile = { evs: Ev[]; open: Ev[]; cursor: number; format?: number }
/** Bei 2 wird einmal alles neu geholt, auch Ereignisse, die ältere Fassungen nicht kannten. */
const FORMAT = 2
type Identity = { host: string; user: string; key: string }
const profiles = new Map<string, Promise<Data>>()
const locks = new Map<string, Promise<void>>()
const file = (n: string) => fetch(chrome.runtime.getURL(n))

async function identity(): Promise<Identity> {
  const { host } = await chrome.storage.local.get('host')
  if (!host) throw new Error('Noch keine App-Adresse eingetragen.')
  const session = await readSession(`${host}/.auth/me`)
  if (session.state !== 'signed-in')
    throw new Error('Nicht angemeldet oder nicht eingeladen. Öffne die App und melde dich an.')
  return { host, user: session.account.id, key: `profile:${JSON.stringify([host, session.account.id])}` }
}
async function stored(key: string): Promise<Profile> {
  const value = (await chrome.storage.local.get(key))[key]
  return value ?? { evs: [], open: [], cursor: 0 }
}
async function load(key: string): Promise<Data> {
  let ready = profiles.get(key)
  if (!ready) {
    ready = (async () => {
      const [d, lex, saved] = await Promise.all([
        file('dict.json')
          .then((r) => r.json())
          .then(makeDict),
        file('lex.csv')
          .then((r) => r.text())
          .then(parseLex),
        stored(key),
      ])
      const evs = saved.evs.filter(usable)
      extend(d, evs)
      return { d, lex, evs, st: replay(evs, d) }
    })()
    profiles.set(key, ready)
    void ready.catch(() => profiles.delete(key))
  }
  return ready
}
async function locked<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const previous = locks.get(key) ?? Promise.resolve()
  let release!: () => void
  const current = new Promise<void>((resolve) => {
    release = resolve
  })
  locks.set(key, current)
  await previous
  try {
    return await fn()
  } finally {
    release()
    if (locks.get(key) === current) locks.delete(key)
  }
}
async function update(key: string, fn: (saved: Profile) => void) {
  await locked(key, async () => {
    const saved = await stored(key),
      data = await load(key)
    fn(saved)
    await chrome.storage.local.set({ [key]: saved })
    const have = new Set(data.evs.map((e) => e.id)),
      added = saved.evs.filter((e) => usable(e) && !have.has(e.id))
    if (added.length) {
      data.evs = [...data.evs, ...added].sort((a, b) => a.t - b.t)
      extend(data.d, added)
      data.st = replay(data.evs, data.d)
    }
  })
}
const runs = new Map<string, Promise<string>>()
async function sync(): Promise<string> {
  const who = await identity(),
    existing = runs.get(who.key)
  if (existing) return existing
  const run = doSync(who).finally(() => {
    runs.delete(who.key)
  })
  runs.set(who.key, run)
  return run
}
async function doSync(who: Identity): Promise<string> {
  for (;;) {
    const saved = await stored(who.key),
      send = saved.open.slice(0, 200)
    const r = await fetch(`${who.host}/api/sync`, {
      method: 'POST',
      redirect: 'manual',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        expectedUser: who.user,
        since: saved.format === FORMAT ? saved.cursor : 0,
        events: send,
      }),
    })
    if (
      r.status === 401 ||
      r.status === 403 ||
      r.status === 409 ||
      r.type === 'opaqueredirect' ||
      (r.status >= 300 && r.status < 400)
    )
      throw new Error('Das angemeldete Konto hat sich geändert. Bitte erneut abgleichen.')
    if (!r.ok) throw new Error(`Server antwortet mit ${r.status}`)
    const b = await r.json(),
      done = new Set(send.map((e) => e.id))
    if (b.rejected?.length) console.warn('Vom Server abgelehnt:', b.rejected)
    await update(who.key, (p) => {
      const have = new Set(p.evs.map((e) => e.id))
      for (const e of b.events as Ev[])
        if (usable(e) && !have.has(e.id)) {
          have.add(e.id)
          p.evs.push(e)
        }
      p.open = p.open.filter((e) => !done.has(e.id))
      p.cursor = b.cursor
      p.format = FORMAT
    })
    if (!(await stored(who.key)).open.length && !b.more) break
  }
  return `Abgeglichen: ${(await load(who.key)).evs.length} Einträge.`
}
chrome.action.onClicked.addListener(async (tab: any) => {
  try {
    await identity()
    await chrome.action.setBadgeText({ tabId: tab.id, text: '' })
    await chrome.action.setTitle({ tabId: tab.id, title: 'Seite einfärben' })
    void sync().catch((e) => console.error('Abgleich fehlgeschlagen:', e))
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] })
  } catch (e) {
    console.error('Hanzi Leser:', e)
    await chrome.action.setBadgeText({ tabId: tab.id, text: '!' })
    await chrome.action.setTitle({
      tabId: tab.id,
      title: e instanceof Error ? e.message : 'Anmeldung fehlgeschlagen',
    })
  }
})
chrome.runtime.onMessage.addListener((m: any, from: any, reply: (x: unknown) => void) => {
  if (from.id !== chrome.runtime.id) return
  void (async () => {
    if (m.k === 'sync') return reply(await sync())
    const who = await identity(),
      x = await load(who.key)
    if (m.k === 'seg')
      reply(
        m.texts.map((t: string) =>
          segment(t, x.d, x.lex, x.st.split).map((q) => (q.w ? [q.t, status(x.st, q.t)] : [q.t])),
        ),
      )
    else if (m.k === 'look') reply(look(m.z, x.d, x.lex))
    else if (m.k === 'act') {
      const i = look(m.z, x.d, x.lex),
        own = x.d.byZ.has(m.z) ? {} : { py: i.py, de: i.de },
        base = { id: crypto.randomUUID(), t: Date.now(), z: m.z, ...own }
      const e = (
        m.know
          ? { ...base, k: 'know' }
          : {
              ...base,
              k: 'add',
              fam: false,
              s: String(m.s ?? '').slice(0, 120),
              u: String(m.u ?? '').slice(0, 500),
            }
      ) as Ev
      await update(who.key, (p) => {
        p.open.push(e)
        p.evs.push(e)
      })
      reply(status(x.st, m.z))
      void sync().catch((error) => console.error('Abgleich fehlgeschlagen:', error))
    }
  })().catch((e) => reply({ error: e instanceof Error ? e.message : 'Anfrage fehlgeschlagen.' }))
  return true
})
