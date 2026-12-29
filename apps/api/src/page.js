// Holt eine Webseite und gibt nur den Lesetext zurück. Interne Adressen sind gesperrt.
import { lookup } from 'node:dns/promises'
import { BlockList, isIP } from 'node:net'
import { Readability } from '@mozilla/readability'
import { parseHTML } from 'linkedom'
import { principal } from './handler.js'

const bad = new BlockList()
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3], ['168.63.129.16', 32]]) bad.addSubnet(a, n, 'ipv4')
for (const [a, n] of [['::', 128], ['::1', 128], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8], ['64:ff9b::', 96]]) bad.addSubnet(a, n, 'ipv6')
export const blocked = (ip) => { const v = isIP(ip); return !v || /^::ffff:/i.test(ip) || bad.check(ip, v === 6 ? 'ipv6' : 'ipv4') }
export async function check(raw, resolve = (h) => lookup(h, { all: true })) {
  const u = new URL(raw); if (!['https:', 'http:'].includes(u.protocol) || u.username || (u.port && !['80', '443'].includes(u.port))) throw new Error('Diese Adresse ist nicht erlaubt')
  const h = u.hostname.replace(/^\[|\]$/g, ''), ips = isIP(h) ? [h] : (await resolve(h)).map((x) => x.address)
  if (!ips.length || ips.some(blocked)) throw new Error('Diese Adresse ist nicht erlaubt')
  return u
}
const MAX = 3_000_000
export async function load(raw, { get = fetch, resolve } = {}) {
  let u = await check(raw, resolve), r
  for (let i = 0; ; i++) {
    r = await get(u, { redirect: 'manual', signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'Mozilla/5.0 (Hanzi Leser)', 'accept-language': 'zh-CN,zh' } })
    const to = r.status >= 300 && r.status < 400 && r.headers.get('location'); if (!to) break
    if (i === 4) throw new Error('Zu viele Weiterleitungen'); u = await check(new URL(to, u), resolve)
  }
  if (!r.ok) throw new Error(`Seite antwortet mit ${r.status}`)
  if (!/html|text/.test(r.headers.get('content-type') ?? 'text')) throw new Error('Das ist keine Textseite')
  const parts = []; let n = 0
  for await (const c of r.body) { n += c.length; if (n > MAX) break; parts.push(c) }
  const buf = Buffer.concat(parts), top = buf.subarray(0, 3000).toString('latin1')
  const cs = (/charset=["']?([\w-]+)/i.exec(r.headers.get('content-type') ?? '') ?? /charset=["']?([\w-]+)/i.exec(top))?.[1]?.toLowerCase() ?? 'utf-8'
  const html = new TextDecoder(/^gb/.test(cs) ? 'gb18030' : cs === 'big5' ? 'big5' : 'utf-8').decode(buf)
  return extract(html, String(u))
}
export function extract(html, url) {
  const { document } = parseHTML(/<body[\s>]/i.test(html) ? html : `<!doctype html><html><head></head><body>${html}</body></html>`), art = new Readability(document).parse()
  if (!art) throw new Error('Auf der Seite wurde kein Lesetext gefunden')
  const body = parseHTML(`<body>${art.content}</body>`).document, seen = [...body.querySelectorAll('p,li,h1,h2,h3,blockquote')].filter((e) => !e.querySelector('p,li')).map((e) => e.textContent.replace(/\s+/g, ' ').trim())
  const text = (seen.some((x) => /[\u4e00-\u9fff]/.test(x)) ? seen : art.textContent.split(/\n+/).map((x) => x.trim())).filter((x) => /[\u4e00-\u9fff]/.test(x)).join('\n')
  if (!text) throw new Error('Auf der Seite steht kein chinesischer Text')
  return { title: (art.title || 'Webseite').slice(0, 80), body: text.slice(0, 6000), url }
}
export async function page({ header, body, ...o }) {
  if (!principal(header)) return { status: 403, jsonBody: { error: 'Kein Zugriff' } }
  if (typeof body?.url !== 'string' || body.url.length > 2000) return { status: 400, jsonBody: { error: 'Ungültige Adresse' } }
  try { return { status: 200, jsonBody: await load(body.url, o) } } catch (e) { return { status: 422, jsonBody: { error: e.code === 'ERR_INVALID_URL' ? 'Ungültige Adresse' : e.name === 'TimeoutError' ? 'Die Seite antwortet nicht' : e.message } } }
}
