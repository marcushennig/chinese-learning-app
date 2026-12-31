try {
  localStorage.removeItem('hanzi.account')
} catch (error) {
  console.error('Lokale Anmeldung konnte nicht zurückgesetzt werden:', error)
  document.getElementById('storage-error').textContent =
    'Die lokale Anmeldung konnte nicht zurückgesetzt werden. Bitte Browserdaten löschen.'
}
