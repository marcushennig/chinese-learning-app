// Version der App. Haupt- und Nebenversion stehen in package.json, die letzte Zahl vergibt GitHub.
export type Version = { version: string; commit: string; date: string }
/** Steht im HTML, siehe vite.config.ts */
function read(): Version {
  try {
    const m = document.querySelector<HTMLMetaElement>('meta[name="version"]')
    if (m) return JSON.parse(m.content) as Version
  } catch {
    /* ohne Seite, zum Beispiel im Test */
  }
  return { version: 'Test', commit: '', date: '' }
}
export const VERSION = read()

export const label = (v: Version) =>
  `Version ${v.version}` +
  (v.commit ? ` (${v.commit}${v.date ? `, ${v.date.split('-').reverse().join('.')}` : ''})` : '')

/** Die veröffentlichte Version, wenn sie eine andere ist als die laufende. */
export async function newer(get: typeof fetch = fetch): Promise<Version | null> {
  try {
    const r = await get(`${import.meta.env.BASE_URL}version.json`, { cache: 'no-store' })
    if (!r.ok) return null
    const v = (await r.json()) as Version
    return typeof v?.version === 'string' && v.version !== VERSION.version ? v : null
  } catch {
    return null // ohne Netz gibt es nichts zu melden
  }
}
/** Holt die neue Version und startet neu. Der Lernstand liegt in der Datenbank und bleibt erhalten. */
export async function update() {
  const reg = await navigator.serviceWorker?.getRegistration().catch(() => undefined)
  if (reg) {
    const ready = new Promise<void>((ok) => {
      navigator.serviceWorker.addEventListener('controllerchange', () => ok(), { once: true })
      setTimeout(ok, 15000)
    })
    await reg.update().then(
      () => ready,
      () => {},
    )
  }
  location.reload()
}
