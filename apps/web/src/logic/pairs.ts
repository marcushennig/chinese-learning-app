// Verwechslungen gezielt üben: dasselbe Satzstück, zwei ähnliche Zeichen, nur eines passt.
import type { Dict, St } from './core'
import type { Examples } from './examples-data'

const LOOK =
  '买卖 大太 人入 土士 未末 己已 问间 我找 午牛 天夫 日目 白百 字学 四西 千干 休体 住往 请清 晴睛 话活 快块 喝渴 师帅 今令 万方 鸟乌 在再 左右 坐座 进近 老考 名各 没设 可司 主住 外处 右石 东车 银很 半平 真直 早旱 票漂 间简 里理 时对 气汽 班玩 房放 包饱 辆两 送道'
    .split(' ')
    .map((p) => [...p] as [string, string])
/** Hier sind oft beide Zeichen richtig, das taugt nicht als Frage. */
const VAGUE = new Set(
  ['他她', '他它', '她它', '作做', '的地', '地的', '得的', '的得', '哪那', '座坐', '坐座'].map(key),
)
function key(p: string | [string, string]) {
  return [...p].sort().join('')
}
export type Quiz = { z: string; o: string; zh: string; de: string; own: number }

/** Zuerst eigene Verwechslungen, dann bekannte Fallen unter Zeichen, die man schon hatte. */
export function quizzes(st: St, d: Dict, ex: Examples, max: number, rnd = Math.random): Quiz[] {
  const seen = (c: string) => st.rec.has(c) || (st.prior.get(c) ?? 0) > 0 || st.skill.has(c),
    own = [...st.conf].sort((a, b) => b[1] - a[1]).map(([p, n]) => [[...p] as [string, string], n] as const)
  const list = [
      ...own,
      ...shuffle(
        LOOK.filter((p) => p.every(seen)),
        rnd,
      ).map((p) => [p, 0] as const),
    ],
    used = new Set<string>(),
    out: Quiz[] = []
  let pool: { zh: string; de: string }[] | null = null
  for (const [p, n] of list) {
    if (out.length >= max) break
    if (used.has(key(p)) || VAGUE.has(key(p)) || p.length !== 2) continue
    used.add(key(p))
    pool ??= [
      ...new Map([
        ...[...ex.values()].flat().map((e) => [e.zh, { zh: e.zh, de: e.de }] as const),
        ...d.sents.map((s) => [s.zh, { zh: s.zh, de: s.de }] as const),
      ]).values(),
    ]
    const [z, o] = rnd() < 0.5 ? p : [p[1], p[0]],
      fit = pool.filter((e) => e.zh.length <= 18 && e.de && e.zh.split(z).length === 2 && !e.zh.includes(o))
    // Kein Wort der App darf entstehen, wenn man das falsche Zeichen einsetzt.
    const clear = fit.filter((e) => {
      const i = e.zh.indexOf(z),
        s = e.zh.slice(0, i) + o + e.zh.slice(i + 1)
      for (let a = Math.max(0, i - 2); a <= i; a++)
        for (let b = Math.max(i + 1, a + 2); b <= Math.min(s.length, a + 4); b++)
          if (d.byZ.has(s.slice(a, b))) return false
      return true
    })
    const known = (e: { zh: string }) => [...e.zh].filter((c) => seen(c)).length / e.zh.length
    const best = clear.sort((a, b) => known(b) - known(a)).slice(0, 6)
    if (best.length) out.push({ z, o, ...best[Math.floor(rnd() * best.length)], own: n })
  }
  return out
}
export function shuffle<T>(l: T[], rnd = Math.random): T[] {
  const a = [...l]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
