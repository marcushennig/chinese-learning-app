// Die Stelle, an der jemand gerade ist. Anders als Antworten wird sie überschrieben, nicht gesammelt.
/** Länger darf eine Stelle als JSON nicht sein. */
export const MAX = 20000
const good = (v) => {
  if (v === null) return true
  return !!v && typeof v === 'object' && !Array.isArray(v) && JSON.stringify(v).length <= MAX
}
/**
 * ask.base: Nummer, auf der die App aufbaut. ask.v: neue Stelle, null löscht, fehlt: nur nachfragen.
 * Passt die Nummer nicht, war inzwischen ein anderes Gerät da. Dann wird nichts überschrieben.
 * Der Kartenstapel (fix) kommt nur einmal. Danach nennt die App nur noch seine Kennung (fid).
 */
export async function spot(store, user, ask) {
  if (!ask || typeof ask !== 'object' || !Number.isInteger(ask.base) || !store.getSpot) return undefined
  for (let i = 0; i < 3; i++) {
    const row = await store.getSpot(user),
      rev = row?.rev ?? 0
    // Zwei Sendungen desselben Geräts können sich überholen. Dann zählt dessen eigene Uhr.
    const own = !!ask.v?.dev && ask.v.dev === row?.v?.dev && ask.v.at > row.v.at
    if (rev !== ask.base && !own) return { rev, v: row?.v ?? null }
    if (ask.v === undefined || !good(ask.v)) return { rev }
    let v = ask.v
    if (v?.box && v.box.fix === undefined) {
      const old = row?.v?.box
      if (!old?.fix || old.fid !== v.box.fid) return { rev, need: true }
      v = { ...v, box: { ...v.box, fix: old.fix } }
      if (!good(v)) return { rev }
    }
    if (await store.putSpot(user, { rev: rev + 1, v }, row?.tag)) return { rev: rev + 1 }
  }
  return undefined
}
