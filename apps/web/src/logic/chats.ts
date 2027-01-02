// Chat-Geschichten: Daten und Regeln ohne Oberfläche
import json from '../data/chats.json'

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
  nachrichten: Nachricht[]
}
export const CHATS = json.chats as unknown as Chat[]
export const chat = (id: string) => CHATS.find((c) => c.id === id)
export const gelesenAls = (id: string) => `chat:${id}`
