import { describe, expect, it, vi } from 'vitest'
import { NetworkError, readSession, validAccount } from './account'

const response = (principal: unknown) =>
  new Response(JSON.stringify({ clientPrincipal: principal }), {
    headers: { 'content-type': 'application/json' },
  })
const fetcher = (result: Response) => vi.fn<typeof fetch>().mockResolvedValue(result)

describe('Microsoft-Sitzung', () => {
  it('akzeptiert nur eingeladene Konten', async () => {
    const principal = {
      userId: 'user-a',
      userDetails: 'a@example.com',
      userRoles: ['authenticated', 'learner'],
    }
    expect(await readSession('/me', fetcher(response(principal)))).toEqual({
      state: 'signed-in',
      account: { id: 'user-a', name: 'a@example.com' },
    })
    expect(
      await readSession('/me', fetcher(response({ ...principal, userRoles: ['authenticated'] }))),
    ).toEqual({ state: 'uninvited' })
    expect(await readSession('/me', fetcher(response(null)))).toEqual({ state: 'signed-out' })
  })
  it('unterscheidet Netzfehler von ungültigen Serverantworten', async () => {
    await expect(
      readSession('/me', vi.fn<typeof fetch>().mockRejectedValue(new Error('offline'))),
    ).rejects.toBeInstanceOf(NetworkError)
    await expect(
      readSession('/me', fetcher(new Response('unavailable', { status: 503 }))),
    ).rejects.not.toBeInstanceOf(NetworkError)
    await expect(
      readSession('/me', fetcher(response({ userId: '../other', userDetails: 'A', userRoles: ['learner'] }))),
    ).rejects.toThrow()
    expect(validAccount({ id: 'a/b', name: 'A' })).toBe(false)
  })
})
