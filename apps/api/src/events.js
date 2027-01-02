// Form der Ereignisse. App, Erweiterung und Server prüfen mit denselben Regeln.
const str = (x) => typeof x === 'string'
const word = (x) => str(x) && x.length > 0
const num = (x) => Number.isFinite(x)
const opt = (x) => x === undefined || x === null || str(x)
const flag = (x) => x === undefined || typeof x === 'boolean'

const SHAPE = {
  place: (e) => word(e.z) && [0, 1, 2].includes(e.v),
  done: () => true,
  rev: (e) =>
    word(e.z) &&
    [1, 2, 3, 4].includes(e.g) &&
    num(e.ms) &&
    (e.e === undefined || ['m', 's', 'c'].includes(e.e)),
  typ: (e) => word(e.s) && str(e.a) && num(e.ms),
  add: (e) => word(e.z) && typeof e.fam === 'boolean' && [e.py, e.de, e.s, e.u].every(opt),
  know: (e) => word(e.z) && opt(e.py) && opt(e.de),
  text: (e) => word(e.x) && str(e.title) && str(e.body) && str(e.src) && opt(e.de) && opt(e.u),
  read: (e) => word(e.x) && num(e.kn) && num(e.n),
  del: (e) => word(e.x),
  split: (e) => word(e.z),
  gram: (e) => word(e.g) && typeof e.ok === 'boolean' && num(e.ms),
  set: (e) => !!e.v && typeof e.v === 'object' && !Array.isArray(e.v),
  mark: (e) => word(e.z) && flag(e.fam) && flag(e.pause) && flag(e.split),
  undo: (e) => word(e.x),
  say: (e) => word(e.z) && [1, 3].includes(e.g) && num(e.ms),
  ear: (e) => ['tone', 'pair'].includes(e.m) && word(e.z) && word(e.a) && num(e.ms),
  flag: (e) => word(e.z) && str(e.note),
  // Probetest. q: Aufgaben-IDs, r: je Aufgabe 0 richtig, 1 oder 2 falsch, - ohne Antwort. Form wie in logic/core.ts
  test: (e) =>
    [1, 2, 3].includes(e.lv) &&
    ['kurz', 'voll'].includes(e.m) &&
    Number.isInteger(e.s) &&
    word(e.q) &&
    str(e.r) &&
    /^[012-]+$/.test(e.r) &&
    e.q.split(' ').length === e.r.length &&
    num(e.x) &&
    str(e.v) &&
    flag(e.o),
}
/** Fotos, die ein neueres Profilbild ersetzt hat. Sie werden wirklich gelöscht, nicht nur ausgeblendet. */
const photo = (e) => e.k === 'set' && str(e.v?.ava) && e.v.ava.startsWith('data:')
export function oldPhotos(events) {
  let last = null
  for (const e of events)
    if (e.k === 'set' && str(e.v?.ava) && (!last || e.t > last.t || (e.t === last.t && e.id > last.id)))
      last = e
  return events.filter((e) => photo(e) && e.id !== last?.id)
}
export const withoutPhoto = (e) => {
  const { ava: _, ...v } = e.v
  return { ...e, v }
}
export const setsPicture = (e) => e.k === 'set' && str(e.v?.ava)
const known = (k) => Object.hasOwn(SHAPE, k)
const base = (e) =>
  !!e && typeof e === 'object' && str(e.id) && e.id.length > 0 && num(e.t) && Math.abs(e.t) < 8e15 && str(e.k)

/** Lässt sich gefahrlos berechnen. Arten aus einer neueren Version bleiben erhalten und werden übersprungen. */
export const usable = (e) => base(e) && (!known(e.k) || SHAPE[e.k](e))
/** Darf gespeichert und abgeglichen werden. */
export const valid = (e) =>
  base(e) &&
  known(e.k) &&
  SHAPE[e.k](e) &&
  e.id.length <= 64 &&
  !/[/\\?#]/.test(e.id) &&
  JSON.stringify(e).length < (e.k === 'text' || e.k === 'set' ? 28000 : 2000) // set: auch ein kleines Profilfoto
