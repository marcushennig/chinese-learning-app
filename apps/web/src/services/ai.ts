// KI-Aufrufe: in der eigenen App über den Azure-Server, in der Vorschau über Claude auf der Seite.
import { charRecall, level, problems, type Dict, type St } from '../logic/core'
import { parse, prompt, type Params } from '../../../api/src/prompt.js'
import { DEMO, host } from './store'
import { cover, segment, status, type Lex } from '../logic/text'

const fail = (e: unknown): never => {
  const c = (e as { code?: string })?.code
  throw new Error(
    c === 'not_granted'
      ? 'Du hast den KI-Zugriff nicht erlaubt.'
      : c === 'rate_limited'
        ? 'Gerade sind zu viele Anfragen offen. Bitte kurz warten.'
        : e instanceof Error
          ? e.message
          : String((e as { message?: string })?.message ?? 'KI nicht erreichbar'),
  )
}
async function ask<K extends 'story' | 'mini' | 'sentence' | 'grammar'>(kind: K, params: Params) {
  if (DEMO) {
    const s = await host()
      ?.use('sample')
      .catch(() => null)
    if (!s)
      throw new Error(
        'KI ist in dieser Ansicht nicht verfügbar. Öffne die Seite in der Claude-App oder auf claude.ai.',
      )
    const r = await s(prompt(kind, params), { modelTier: 'default', cache: false }).catch(fail)
    return parse(kind as 'story', r.text) as unknown
  }
  const r = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ kind, params }),
  }).catch(() => {
    throw new Error('Kein Netz. KI-Texte brauchen eine Verbindung.')
  })
  const j = (await r.json().catch(() => ({}))) as { error?: string }
  if (r.status === 401 || r.status === 403) throw new Error('Bitte zuerst unter Einstellungen anmelden.')
  if (!r.ok) throw new Error(j.error ?? `Server antwortet mit ${r.status}`)
  return j as unknown
}
export const explain = (s: string) =>
  ask('sentence', { s }) as Promise<{ de: string; wort: string; tipp: string }>
export const moreExamples = (title: string, rule: string, d: Dict, st: St) =>
  ask('grammar', { title, rule: rule.replace(/\[\w+\|([^\]]+)\]/g, '$1'), known: vocab(d, st) }) as Promise<{
    ex: { t: [string, string, string][]; de: string }[]
  }>

/** Bekannte Wörter nach Häufigkeit; am Anfang ergänzt um HSK 1, damit überhaupt ein Text entstehen kann. */
export function vocab(d: Dict, st: St): string[] {
  const k = d.words
    .filter((w) => status(st, w.z) !== 'new' && st.rec.has(w.z))
    .sort((a, b) => a.fr - b.fr)
    .map((w) => w.z)
  return [...new Set([...(k.length < 150 ? d.wordsBy[1].map((w) => w.z) : []), ...k])].slice(0, 420)
}
export type Story = {
  title: string
  titleDe: string
  zh: string[]
  de: string[]
  fresh: string[]
  tries: number
}
/** Erzeugt einen Text, zählt die unbekannten Wörter und lässt bei mehr als drei bis zu zweimal neu schreiben. */
export async function story(
  d: Dict,
  st: St,
  lex: Lex | null,
  o: { theme?: string; focus?: string[]; mini?: boolean; onTry?: (n: number) => void },
): Promise<Story> {
  const known = vocab(d, st),
    ok = new Set(known),
    lv = level(st, d, Date.now()).next
  const pend = [...new Set(st.added)].filter((z) => !st.rec.has(z)),
    more = d.words
      .filter((w) => w.lv > 0 && w.lv <= lv && !ok.has(w.z) && !st.rec.has(w.z) && w.z.length > 1)
      .sort((a, b) => a.fr - b.fr)
      .map((w) => w.z)
  const fresh = o.mini ? [] : [...new Set([...pend, ...more])].slice(0, 3),
    focus =
      o.focus ??
      problems(st)
        .slice(0, 2)
        .map((p) => p.z)
  let best: Story | null = null,
    avoid: string[] = []
  for (let i = 1; i <= 3; i++) {
    o.onTry?.(i)
    let r
    try {
      r = (await ask(o.mini ? 'mini' : 'story', { known, fresh, focus, avoid, theme: o.theme })) as Omit<
        Story,
        'fresh' | 'tries'
      >
    } catch (e) {
      if (best) break
      throw e
    }
    const unk = cover(segment(r.zh.join('\n'), d, lex, st.split), st).fresh.filter((z) => !ok.has(z)),
      s = { ...r, fresh: unk, tries: i }
    if (!best || unk.length < best.fresh.length) best = s
    if (unk.length <= (o.mini ? 2 : 3)) break
    avoid = unk.filter((z) => !fresh.includes(z))
  }
  return best!
}
export async function fromUrl(url: string) {
  if (DEMO)
    throw new Error('Links lädt erst die App auf Azure. Kopiere hier den Text der Seite und füge ihn ein.')
  const r = await fetch('/api/page', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url }),
  }).catch(() => {
    throw new Error('Kein Netz')
  })
  const j = (await r.json().catch(() => ({}))) as { error?: string; title: string; body: string; url: string }
  if (r.status === 401 || r.status === 403) throw new Error('Bitte zuerst unter Einstellungen anmelden.')
  if (!r.ok) throw new Error(j.error ?? 'Seite konnte nicht geladen werden')
  return j
}
export const sureChars = (st: St) => [...charRecall(st, Date.now()).values()].filter((r) => r >= 0.8).length
