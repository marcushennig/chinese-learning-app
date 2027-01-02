// Aussprache: für häufige Wörter echte Aufnahmen, sonst die Sprachausgabe des Geräts.
import { useSyncExternalStore } from 'react'
import audio from '../data/audio.json'

const words = new Set(audio.w.split(' ')),
  chars = audio.c as Record<string, string>
/** Einzelne Zeichen kommen als Silbe mit der Lesung der App, damit 长 nicht falsch klingt. */
export const recording = (text: string) =>
  chars[text] ? `syl/${chars[text]}` : text && words.has(text) ? `hsk/${text}` : null
/** Silben mit Aufnahmen in mehreren Tönen, etwa mai: 1234 */
export const TONES = audio.t as Record<string, string>
// Ein einziges Element: iPhones erlauben weiteres Abspielen nur dort, wo schon einmal getippt wurde.
let player: HTMLAudioElement | undefined
export function play(file: string, slow = false, failed = () => {}) {
  const url = `${import.meta.env.BASE_URL}audio/${file.split('/').map(encodeURIComponent).join('/')}.mp3`
  start(url, slow, failed)
  // Einmal ganz laden, damit die Aufnahme später ohne Netz da ist
  if (navigator.serviceWorker?.controller) void fetch(url).catch(() => {})
}
/** Spielt eine Aufnahme von diesem Gerät, zum Beispiel eine eingesprochene Sprechblase. */
export const playUrl = (url: string, failed = () => {}) => start(url, false, failed)
function start(url: string, slow: boolean, failed: () => void) {
  stop()
  if (typeof Audio === 'undefined') return failed()
  const p = (player ??= new Audio()),
    id = run
  let done = false
  const fail = () => {
    if (!done && id === run) failed()
    done = true
  }
  p.onerror = fail
  p.src = url
  p.playbackRate = slow ? 0.7 : 1
  p.play().catch(fail)
}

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
  player?.pause()
  if (state.speaking) put({ speaking: '' })
}
/** Teilt nach Satzenden, weil manche Browser lange Texte nach rund 15 Sekunden abbrechen. */
export const chunks = (text: string) =>
  (text.match(/[^。！？!?\n]+[。！？!?]*[”"’」]?/g) ?? []).map((s) => s.trim()).filter(Boolean)
export function say(text: string, rate = 0.9) {
  const file = recording(text)
  if (file) play(file, rate < 0.7, () => speak(text, rate))
  else speak(text, rate)
}
function speak(text: string, rate: number) {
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
