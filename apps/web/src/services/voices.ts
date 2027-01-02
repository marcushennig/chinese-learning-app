// Eingesprochene Sprechblasen. Sie liegen nur in der Datenbank dieses Geräts und werden nie abgeglichen.
import { useEffect, useState } from 'react'
import { datei, groesse, lies, MAX_BYTES } from '../logic/stimmen'
import { playUrl, say } from './speech'
import { download, useApp, voices } from './store'

const subs = new Set<() => void>()
const changed = () => subs.forEach((f) => f())
const table = () => {
  const t = voices()
  if (!t) throw new Error('Dieser Browser speichert hier nichts dauerhaft.')
  return t
}
/** Aufnahmen einer Folge als abspielbare Adressen. Sie sind schon da, bevor getippt wird: iPhones
 * erlauben das Abspielen nur direkt nach dem Tippen. */
export function useVoices(c: string): Map<string, string> {
  const [m, set] = useState<Map<string, string>>(new Map()),
    { ready } = useApp()
  useEffect(() => {
    let on = true,
      urls: string[] = []
    const load = async () => {
      const rows =
        (await voices()
          ?.where('c')
          .equals(c)
          .toArray()
          .catch(() => [])) ?? []
      if (!on) return
      urls.forEach((u) => URL.revokeObjectURL(u))
      const next = new Map(rows.map((r) => [r.k, URL.createObjectURL(new Blob([r.data], { type: r.type }))]))
      urls = [...next.values()]
      set(next)
    }
    void load()
    subs.add(load)
    return () => {
      on = false
      subs.delete(load)
      urls.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [c, ready])
  return m
}
/** Gibt es eine Aufnahme, spielt sie, sonst spricht das Gerät. */
export const speakLine = (text: string, url?: string) => (url ? playUrl(url, () => say(text)) : say(text))

export async function saveVoice(k: string, c: string, b: Blob) {
  if (!b.size) throw new Error('Die Aufnahme ist leer.')
  if (b.size > MAX_BYTES) throw new Error('Die Aufnahme ist zu groß.')
  const type = /^audio\//.test(b.type) ? b.type : 'audio/mp4'
  await table().put({ k, c, type, data: await b.arrayBuffer(), t: Date.now() })
  changed()
}
export async function dropVoice(k: string) {
  await table().delete(k)
  changed()
}
/** Ohne Folge: alle */
export async function dropVoices(c?: string) {
  if (c) await table().where('c').equals(c).delete()
  else await table().clear()
  changed()
}
/** Zahl und Größe je Folge */
export function useVoiceSize() {
  const [s, set] = useState<Map<string, { n: number; bytes: number }>>(new Map())
  useEffect(() => {
    let on = true
    const load = async () => {
      const m = new Map<string, { n: number; bytes: number }>()
      await voices()
        ?.each((r) => {
          const x = m.get(r.c) ?? { n: 0, bytes: 0 }
          m.set(r.c, { n: x.n + 1, bytes: x.bytes + r.data.byteLength })
        })
        .catch(() => {})
      if (on) set(m)
    }
    void load()
    subs.add(load)
    return () => {
      on = false
      subs.delete(load)
    }
  }, [])
  const all = [...s.values()]
  return {
    je: s,
    n: all.reduce((a, x) => a + x.n, 0),
    text: groesse(all.reduce((a, x) => a + x.bytes, 0)),
  }
}
export const exportVoices = async () =>
  download(
    `hanzi-stimmen-${new Date().toISOString().slice(0, 10)}.json`,
    'application/json',
    datei(await table().toArray()),
  )
export async function importVoices(file: File) {
  if (file.size > 300_000_000) throw new Error('Die Datei ist zu groß.')
  const { gut, schlecht } = lies(await file.text())
  await table().bulkPut(gut)
  changed()
  return { added: gut.length, skipped: schlecht }
}
