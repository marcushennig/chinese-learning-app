// Alles, was im Leser steht: eigene und KI-Texte, danach die mitgelieferten Geschichten
import type { TextX } from '../logic/core'
import { STORIES } from './stories'

export type Item = {
  x: string
  title: string
  sub: string
  body: string
  de?: string
  src: TextX['src'] | 'app'
  u?: string
}
export const allTexts = (texts: Map<string, TextX>): Item[] => [
  ...[...texts.values()]
    .sort((a, b) => b.t - a.t)
    .map((t) => {
      const [zh, ...r] = t.title.split(' | ')
      return { x: t.x, title: zh, sub: r.join(' | '), body: t.body, de: t.de, src: t.src, u: t.u }
    }),
  ...STORIES.map((s) => ({
    x: s.id,
    title: s.title,
    sub: s.titleDe,
    body: s.zh.join('\n'),
    de: s.de.join('\n'),
    src: 'app' as const,
  })),
]
