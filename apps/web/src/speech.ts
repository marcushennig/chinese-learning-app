// Sprachausgabe des Geräts: Stimme wählen, längere Texte satzweise vorlesen, anhalten.
import { useSyncExternalStore } from 'react'

const synth = () => (typeof speechSynthesis === 'undefined' ? undefined : speechSynthesis)
type State = { speaking: string; missing: boolean }
let state: State = { speaking: '', missing: !synth() },
  run = 0
const subs = new Set<() => void>()
const put = (p: Partial<State>) => {
  state = { ...state, ...p }
  subs.forEach((f) => f())
}

/** Hochchinesische Stimme; Kantonesisch (zh-HK, yue) zählt nicht. */
export function pickVoice<T extends { lang: string }>(voices: T[]): T | undefined {
  const by = (r: RegExp) => voices.find((v) => r.test(v.lang))
  return by(/^zh[-_](hans[-_])?cn/i) ?? by(/^cmn/i) ?? by(/^zh[-_](sg|tw)/i) ?? by(/^zh$/i)
}
function check() {
  const v = synth()?.getVoices() ?? []
  // Eine leere Liste heißt oft nur, dass die Stimmen noch laden.
  put({ missing: !synth() || (v.length > 0 && !pickVoice(v)) })
}
if (synth()) {
  check()
  synth()!.addEventListener?.('voiceschanged', check)
}
export const useSpeech = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => state,
  )

export function stop() {
  run++
  synth()?.cancel()
  if (state.speaking) put({ speaking: '' })
}
/** Teilt nach Satzenden, weil manche Browser lange Texte nach rund 15 Sekunden abbrechen. */
export const chunks = (text: string) =>
  (text.match(/[^。！？!?\n]+[。！？!?]*[”"’」]?/g) ?? []).map((s) => s.trim()).filter(Boolean)
export function say(text: string, rate = 0.9) {
  const s = synth()
  if (!s) return
  stop()
  const id = run,
    voice = pickVoice(s.getVoices()),
    parts = chunks(text)
  const end = () => {
    if (id === run) put({ speaking: '' })
  }
  parts.forEach((p, i) => {
    const u = new SpeechSynthesisUtterance(p)
    u.lang = 'zh-CN'
    u.rate = rate
    if (voice) u.voice = voice
    if (i === parts.length - 1) u.onend = end
    u.onerror = end
    s.speak(u)
  })
  if (parts.length) put({ speaking: text })
}
