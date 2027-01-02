export function handle(q: {
  header: string | null
  body: unknown
  store: unknown
  now?: number
}): Promise<{ status: number; jsonBody: unknown }>
