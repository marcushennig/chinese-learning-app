/** via: womit angemeldet. Fehlt bei Konten, die vor der GitHub-Anmeldung gemerkt wurden, also Microsoft. */
export type Account = { id: string; name: string; via?: 'aad' | 'github' }
export type Session = { state: 'signed-in'; account: Account } | { state: 'signed-out' | 'uninvited' }

export class NetworkError extends Error {}

export function validAccount(value: unknown): value is Account {
  if (!value || typeof value !== 'object') return false
  const account = value as Partial<Account>
  return (
    typeof account.id === 'string' &&
    /^[\w.@-]{1,128}$/.test(account.id) &&
    typeof account.name === 'string' &&
    account.name.length > 0
  )
}

/** Direkt zum Anbieter des Kontos. Beim falschen Anbieter käme man in ein anderes Konto. */
export const loginUrl = (account: Account | null) =>
  `/.auth/login/${account?.via === 'github' ? 'github' : 'aad'}?post_login_redirect_uri=/`

export async function readSession(url = '/.auth/me', request: typeof fetch = fetch): Promise<Session> {
  let response: Response
  try {
    response = await request(url, {
      cache: 'no-store',
      credentials: 'include',
      signal: AbortSignal.timeout(8000),
    })
  } catch {
    throw new NetworkError('Anmeldung nicht erreichbar.')
  }
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json'))
    throw new Error('Anmeldestatus konnte nicht geprüft werden.')
  const data = await response.json()
  const p = data?.clientPrincipal
  if (!p) return { state: 'signed-out' }
  const account: Account = {
    id: p.userId,
    name: p.userDetails,
    via: p.identityProvider === 'github' ? 'github' : 'aad',
  }
  if (!validAccount(account) || !Array.isArray(p.userRoles)) throw new Error('Ungültiger Anmeldestatus.')
  if (!p.userRoles.includes('learner')) return { state: 'uninvited' }
  return { state: 'signed-in', account }
}
