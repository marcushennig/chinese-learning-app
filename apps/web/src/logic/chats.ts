// Chat-Geschichten: Daten und Regeln ohne Oberfläche
import json from '../data/chats.json'
import { satzPinyin, trenne } from './comics'
import type { Dict } from './core'
import type { Lex, Tok } from './text'

export type Nachricht = { von: string; zh: string; de: string; hinweis?: string }
export type Chat = {
  id: string
  titel: string
  titelDe: string
  text: string
  hsk: number
  ich: string // wessen Handy man sieht
  personen: Record<string, string> // Name, dazu die Aussprache
  gloss: Record<string, string>
  extra: string[] // erlaubte Wörter über dem Level, höchstens drei
  namen: string[]
  nachrichten: Nachricht[]
}
export const CHATS = json.chats as unknown as Chat[]
export const chat = (id: string) => CHATS.find((c) => c.id === id)
export const gelesenAls = (id: string) => `chat:${id}`
/** Zerlegt eine Nachricht. Namen bleiben ganz und sind keine Vokabeln. */
export function zerlege(text: string, c: Chat, d: Dict, lex?: Lex | null, no?: Set<string>): Tok[] {
  const namen = Object.keys(c.personen)
  return text
    .split(new RegExp(`(${namen.join('|')})`))
    .filter(Boolean)
    .flatMap((s) => (namen.includes(s) ? [{ t: s, w: false }] : trenne(s, c, d, lex, no)))
}
/** Ganze Nachricht in Pinyin */
export function pinyin(toks: Tok[], c: Chat, d: Dict, lex?: Lex | null): string {
  const s = satzPinyin(toks, d, lex)
  return Object.entries(c.personen)
    .reduce((x, [zh, py]) => x.replaceAll(zh, ` ${py} `), s)
    .replace(/ +/g, ' ')
    .replace(/ ([,.!?:])/g, '$1')
    .trim()
}
