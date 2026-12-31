try {
  localStorage.removeItem('hanzi.account')
} catch (error) {
  console.error('Lokale Anmeldung konnte nicht zurückgesetzt werden:', error)
  document.getElementById('storage-error').textContent =
    'Die lokale Anmeldung konnte nicht zurückgesetzt werden. Bitte Browserdaten löschen.'
}

// Angemeldet, aber ohne Einladung: sagen, mit welchem Konto, damit man es für die Einladung weitergeben kann.
fetch('/.auth/me', { cache: 'no-store' })
  .then((r) => r.json())
  .then(({ clientPrincipal: p }) => {
    if (!p || p.userRoles.includes('learner')) return
    const box = document.getElementById('uninvited')
    box.textContent = `Du bist mit ${p.identityProvider === 'github' ? 'GitHub' : 'Microsoft'} als „${p.userDetails}“ angemeldet, aber dieses Konto ist nicht eingeladen. Bitte um eine Einladung für genau dieses Konto oder wechsle das Konto.`
    box.hidden = false
  })
  .catch((error) => console.warn('Anmeldestatus nicht lesbar:', error))
