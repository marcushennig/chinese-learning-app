// Hält Wörterbuch und Lernstand, färbt auf Anfrage und gleicht mit der App ab.
import { extend, makeDict, replay, type Dict, type Ev, type St } from '../../web/src/core'
import { look, parseLex, segment, status, type Lex } from '../../web/src/text'
declare const chrome: any

type Data = { d: Dict; lex: Lex; evs: Ev[]; st: St }
let ready: Promise<Data> | null = null
const file = (n: string) => fetch(chrome.runtime.getURL(n))
const load = () => (ready ??= (async () => {
  const [d, lex, s] = await Promise.all([file('dict.json').then((r) => r.json()).then(makeDict), file('lex.csv').then((r) => r.text()).then(parseLex), chrome.storage.local.get('evs')])
  const evs: Ev[] = s.evs ?? []; extend(d, evs); return { d, lex, evs, st: replay(evs, d) }
})())
async function add(list: Ev[]) {
  const x = await load(), have = new Set(x.evs.map((e) => e.id)), neu = list.filter((e) => !have.has(e.id)); if (!neu.length) return
  x.evs = [...x.evs, ...neu].sort((a, b) => a.t - b.t); extend(x.d, neu); x.st = replay(x.evs, x.d); await chrome.storage.local.set({ evs: x.evs })
}
let run: Promise<string> | null = null
const sync = () => (run ??= doSync().finally(() => { run = null }))
async function doSync(): Promise<string> {
  const { host, cursor = 0, open = [] } = await chrome.storage.local.get(['host', 'cursor', 'open']); if (!host) return 'Noch keine App-Adresse eingetragen.'
  let since = cursor, send: Ev[] = open
  try {
    for (;;) {
      const r = await fetch(`${host}/api/sync`, { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ since, events: send.slice(0, 200) }) })
      if (r.status === 401 || r.status === 403) return 'Nicht angemeldet. Öffne die App in diesem Browser und melde dich an.'
      if (!r.ok) return `Server antwortet mit ${r.status}`
      const b = await r.json(), done = new Set(send.slice(0, 200).map((e) => e.id)); await add(b.events); since = b.cursor
      const now = (await chrome.storage.local.get('open')).open ?? []; send = now.filter((e: Ev) => !done.has(e.id)); await chrome.storage.local.set({ cursor: since, open: send })
      if (!send.length && !b.more) break
    }
    return `Abgeglichen: ${(await load()).evs.length} Einträge.`
  } catch { return 'App nicht erreichbar.' }
}
chrome.action.onClicked.addListener(async (tab: any) => {
  void load(); await Promise.race([sync(), new Promise((r) => setTimeout(r, 2500))])
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] }).catch(() => {})
})
chrome.runtime.onMessage.addListener((m: any, from: any, reply: (x: unknown) => void) => {
  if (from.id !== chrome.runtime.id) return
  void (async () => {
    const x = await load()
    if (m.k === 'seg') reply(m.texts.map((t: string) => segment(t, x.d, x.lex, x.st.split).map((q) => q.w ? [q.t, status(x.st, q.t)] : [q.t])))
    else if (m.k === 'look') reply(look(m.z, x.d, x.lex))
    else if (m.k === 'sync') reply(await sync())
    else if (m.k === 'act') {
      const i = look(m.z, x.d, x.lex), own = x.d.byZ.has(m.z) ? {} : { py: i.py, de: i.de }, base = { id: crypto.randomUUID(), t: Date.now(), z: m.z, ...own }
      const e = (m.know ? { ...base, k: 'know' } : { ...base, k: 'add', fam: false, s: String(m.s ?? '').slice(0, 120), u: String(m.u ?? '').slice(0, 500) }) as Ev
      const { open = [] } = await chrome.storage.local.get('open'); await chrome.storage.local.set({ open: [...open, e] }); await add([e]); reply(status((await load()).st, m.z)); void sync()
    }
  })(); return true
})
