export const KINDS: string[]
export type Params = {
  known?: string[]
  fresh?: string[]
  focus?: string[]
  avoid?: string[]
  theme?: string
  s?: string
  title?: string
  rule?: string
}
export function prompt(kind: string, p?: Params): string
export function parse(
  kind: 'story' | 'mini',
  text: string,
): { title: string; titleDe: string; zh: string[]; de: string[] }
export function parse(kind: 'sentence', text: string): { de: string; wort: string; tipp: string }
export function parse(kind: 'grammar', text: string): { ex: { t: [string, string, string][]; de: string }[] }
