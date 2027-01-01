// Erfundene Lernhistorie über 36 Tage, nur für die Vorschau.
import { DAY, dayOf, type Dict, type Err, type Ev } from '../logic/core'
import { LESSONS } from '../content/lessons'
import { STORIES } from '../content/stories'
export function sample(d: Dict): Ev[] {
  let seed = 11,
    n = 0
  const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    ms = () => Math.round(900 + (3600 * (R() + R() + R())) / 1.5 + (R() < 0.06 ? 6000 : 0))
  const now = Date.now(),
    t0 = now - 36 * DAY,
    out: Ev[] = [],
    pr = new Map<string, number>()
  const put = (t: number, e: object) => {
    out.push({ id: `demo-${n++}`, t: Math.min(t + (n % 997), now - 60000), ...e } as Ev)
  }
  const P = [
    [0.96, 0.99],
    [0.88, 0.95],
    [0.12, 0.2],
  ]
  ;[1, 2, 3].forEach((k) =>
    d.chars[k].forEach((z) => {
      const r = R(),
        v = r < P[k - 1][0] ? 2 : r < P[k - 1][1] ? 1 : 0
      pr.set(z, v)
      put(t0, { k: 'place', z, v })
    }),
  )
  put(t0 + 1000, { k: 'done' })
  const all = [1, 2, 3].flatMap((k) => d.wordsBy[k]),
    min = (z: string) => Math.min(...[...z].map((c) => pr.get(c) ?? 0))
  const neu = all.filter((w) => !min(w.z)).sort((a, b) => a.fr - b.fr),
    old = all.filter((w) => min(w.z)),
    act: { z: string; last: number; iv: number }[] = [],
    hard = new Set(['银', '忘', '买'])
  for (let q = 1; q <= 35; q++) {
    if (q % 9 === 6) continue
    const t = t0 + q * DAY
    for (const w of neu.splice(0, 5)) {
      put(t, { k: 'rev', z: w.z, g: 3, ms: ms() })
      act.push({ z: w.z, last: q, iv: 2.4 })
    }
    for (const a of act)
      if (q - a.last >= a.iv) {
        const ok = R() < 0.9
        put(t, {
          k: 'rev',
          z: a.z,
          g: ok ? 3 : 1,
          ms: ms(),
          ...(ok ? {} : { e: (['m', 's', 'c', 'c'] as Err[])[Math.floor(R() * 4)] }),
        })
        a.last = q
        a.iv = ok ? a.iv * 2.5 : 1
      }
    for (let i = 0; i < 32; i++) {
      const w = old[Math.floor(R() * old.length)],
        ok = R() < ([...w.z].some((c) => hard.has(c)) ? 0.35 : 0.95)
      put(t, {
        k: 'rev',
        z: w.z,
        g: ok ? 3 : 1,
        ms: ms(),
        ...(ok ? {} : { e: w.z.includes('银') ? 's' : 'm' }),
      })
    }
    for (let i = 0; i < 4; i++) {
      const s = d.sents[Math.floor(R() * d.sents.length)]
      put(t, { k: 'typ', s: s.zh, a: R() < 0.6 ? s.zh.replace('买', '卖') : s.zh, ms: 7000 })
    }
    if (q % 4 === 0) {
      const s = STORIES[(q / 4) % STORIES.length]
      put(t, { k: 'read', x: s.id, kn: 0.7 + q * 0.006, n: 60 })
    }
    if (q === 12 || q === 20) put(t, { k: 'gram', g: LESSONS[q === 12 ? 0 : 3].id, ok: true, ms: 20000 })
  }
  void dayOf
  return out
}
