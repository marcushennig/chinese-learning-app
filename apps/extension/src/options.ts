declare const chrome: any
const h = document.getElementById('host') as HTMLInputElement,
  m = document.getElementById('msg')!
void chrome.storage.local.get('host').then((s: any) => {
  h.value = s.host ?? ''
})
document.getElementById('f')!.addEventListener('submit', async (e) => {
  e.preventDefault()
  const o = new URL(h.value).origin
  if (!(await chrome.permissions.request({ origins: [`${o}/*`] }))) {
    m.textContent = 'Ohne diese Erlaubnis kann die Erweiterung deinen Wortstand nicht laden.'
    return
  }
  await chrome.storage.local.set({ host: o })
  m.textContent = 'Wird abgeglichen …'
  const result = await chrome.runtime.sendMessage({ k: 'sync' })
  m.textContent = typeof result === 'string' ? result : result.error
})
document.getElementById('legacy')!.addEventListener('click', async () => {
  const { evs } = await chrome.storage.local.get('evs')
  if (!Array.isArray(evs) || !evs.length) {
    m.textContent = 'Kein alter Lernstand in der Erweiterung gefunden.'
    return
  }
  const url = URL.createObjectURL(
    new Blob([JSON.stringify({ app: 'hanzi', version: 1, events: evs })], { type: 'application/json' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = 'hanzi-erweiterung-alt.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
  m.textContent = 'Datei gespeichert. Lade sie nur in das passende Konto in der App.'
})
