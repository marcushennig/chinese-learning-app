// Drei Beispielsätze je Wort, vom leichten zum schweren. Gebaut mit tools/examples/build.mjs.
export type Example = { zh: string; de: string; src: string } // src: Satznummer bei Tatoeba, sonst leer
export type Examples = Map<string, Example[]>

export function parseExamples(csv: string): Examples {
  const [a, b = ''] = csv.split('\n\n'),
    pool = a.split('\n').map((l): Example => {
      const [zh, de, src = ''] = l.split('\t')
      return { zh, de, src }
    }),
    m: Examples = new Map()
  for (const l of b.split('\n')) {
    const [z, i] = l.split('\t')
    if (i)
      m.set(
        z,
        i.split(',').flatMap((n) => pool[+n] ?? []),
      )
  }
  return m
}
let job: Promise<Examples> | null = null
export const loadExamples = () =>
  (job ??= fetch(`${import.meta.env.BASE_URL}examples.csv`)
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status))
      return r.text()
    })
    .then(parseExamples)
    .catch((e) => {
      job = null // beim nächsten Mal erneut versuchen
      throw e
    }))
