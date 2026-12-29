declare const chrome: any
const h = document.getElementById('host') as HTMLInputElement, m = document.getElementById('msg')!
void chrome.storage.local.get('host').then((s: any) => { h.value = s.host ?? '' })
document.getElementById('f')!.addEventListener('submit', async (e) => {
  e.preventDefault(); const o = new URL(h.value).origin
  if (!(await chrome.permissions.request({ origins: [`${o}/*`] }))) { m.textContent = 'Ohne diese Erlaubnis kann die Erweiterung deinen Wortstand nicht laden.'; return }
  await chrome.storage.local.set({ host: o, cursor: 0 }); m.textContent = 'Wird abgeglichen …'; m.textContent = await chrome.runtime.sendMessage({ k: 'sync' })
})
