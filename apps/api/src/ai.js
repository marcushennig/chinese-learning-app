// KI-Texte: nur für eingeladene Konten, mit Tageslimit. Der Schlüssel bleibt auf dem Server.
import { principal } from './handler.js'
import { KINDS, parse, prompt } from './prompt.js'

export const LIMIT = () => Number(process.env.AI_DAILY_LIMIT ?? 40)
/** counter(user, day) erhöht den Tageszähler und gibt den neuen Stand zurück. */
export async function ai({
  header,
  body,
  counter,
  key = process.env.ANTHROPIC_API_KEY,
  model = process.env.AI_MODEL || 'claude-sonnet-5-6',
  call = fetch,
  now = new Date(),
}) {
  const user = principal(header)
  if (!user) return { status: 403, jsonBody: { error: 'Kein Zugriff' } }
  if (!KINDS.includes(body?.kind) || typeof (body.params ?? {}) !== 'object')
    return { status: 400, jsonBody: { error: 'Ungültige Anfrage' } }
  if (!key)
    return {
      status: 503,
      jsonBody: { error: 'KI ist noch nicht eingerichtet. Siehe Anleitung, Abschnitt KI-Texte.' },
    }
  if ((await counter(user, now.toISOString().slice(0, 10))) > LIMIT())
    return {
      status: 429,
      jsonBody: { error: `Tageslimit von ${LIMIT()} KI-Anfragen erreicht. Morgen geht es weiter.` },
    }
  const r = await call('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal: AbortSignal.timeout(40000),
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model,
      max_tokens: 2000,
      messages: [{ role: 'user', content: prompt(body.kind, body.params) }],
    }),
  })
  if (!r.ok)
    return {
      status: 502,
      jsonBody: {
        error: r.status === 401 ? 'Der KI-Schlüssel ist ungültig.' : `KI-Dienst antwortet mit ${r.status}`,
      },
    }
  const text = ((await r.json()).content ?? [])
    .filter((c) => c.type === 'text')
    .map((c) => c.text)
    .join('')
  try {
    return { status: 200, jsonBody: parse(body.kind, text) }
  } catch (e) {
    return {
      status: 502,
      jsonBody: { error: e instanceof SyntaxError ? 'Antwort der KI war nicht lesbar' : e.message },
    }
  }
}
