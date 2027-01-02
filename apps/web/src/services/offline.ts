// Comic-Bilder kommen nach dem Start im Hintergrund aufs Gerät, eines nach dem anderen und jedes nur einmal.
import { useSyncExternalStore } from 'react'
import { SERIEN } from '../logic/comics'
import { DEMO, peek } from './store'

declare const __BILDER__: Record<string, string>
const KENNUNG = typeof __BILDER__ === 'undefined' ? {} : __BILDER__
/** Adresse mit Kennung aus dem Inhalt: Ein geändertes Bild hat eine neue Adresse und wird neu geladen. */
export const bild = (b: string) => import.meta.env.BASE_URL + b + (KENNUNG[b] ? `?v=${KENNUNG[b]}` : '')
export const bilder = (panels: { bild: string }[]) => panels.map((p) => bild(p.bild))

const CACHE = 'comics'
const alle = () => [
  ...new Set(
    SERIEN.flatMap((s) => [bild(s.bild), ...s.folgen.flatMap((f) => f.panels.map((p) => bild(p.bild)))]),
  ),
]
type Da = { bekannt: boolean; da: Set<string> }
let stand: Da = { bekannt: false, da: new Set() },
  zuerst: string[] = [],
  laeuft = false
const subs = new Set<() => void>()
function melde(da: Set<string>) {
  stand = { bekannt: true, da }
  subs.forEach((f) => f())
}
/** Welche Bilder schon auf dem Gerät liegen. bekannt: erst nach dem Nachsehen */
export const useOffline = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => stand,
  )
const kann = () => !DEMO && 'caches' in globalThis && !!navigator.serviceWorker?.controller

/** Lädt, was fehlt, und löscht, was es nicht mehr gibt. Nach einem Abbruch geht es beim nächsten Start weiter. */
export async function ladeComics(): Promise<void> {
  if (laeuft || !kann()) return
  laeuft = true
  try {
    const c = await caches.open(CACHE),
      soll = alle(),
      da = new Set<string>()
    for (const r of await c.keys()) {
      const u = new URL(r.url),
        x = u.pathname + u.search
      if (soll.includes(x)) da.add(x)
      else await c.delete(r)
    }
    melde(da)
    const versucht = new Set<string>()
    for (;;) {
      const offen = (x: string) => !da.has(x) && !versucht.has(x),
        // Mit „Daten sparen“ kommen nur die Bilder der geöffneten Folge.
        x = zuerst.find(offen) ?? (peek().set.saver ? undefined : soll.find(offen))
      if (!x || navigator.onLine === false) break
      versucht.add(x)
      try {
        // Ein Bild, das die Ansicht gerade selbst geholt hat, liegt dann schon da.
        if (!(await c.match(x))) {
          const r = await fetch(x)
          if (r.status !== 200) continue
          if (!(await c.match(x))) await c.put(x, r)
        }
        da.add(x)
        melde(new Set(da))
      } catch {
        break // kein Netz oder kein Platz
      }
    }
  } catch {
    /* Speicher gesperrt: Bilder kommen dann beim Lesen */
  } finally {
    laeuft = false
  }
}
/** Die geöffnete Folge kommt zuerst dran. */
export function brauche(panels: { bild: string }[]) {
  zuerst = bilder(panels)
  void ladeComics()
}
/** Nach dem Start, wenn das Wichtige geladen ist, und immer, wenn das Netz zurück ist */
export function starteComics() {
  if (DEMO) return
  const los = () => void ladeComics()
  setTimeout(los, 4000)
  addEventListener('online', los)
  navigator.serviceWorker?.addEventListener('controllerchange', los)
}
