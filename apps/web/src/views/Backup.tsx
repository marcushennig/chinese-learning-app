import { login, useApp } from '../services/store'

export function Backup() {
  const { sync: s, volatile } = useApp()
  if (volatile)
    return (
      <p className="note">
        Dieser Browser speichert hier nichts dauerhaft. Dein Stand geht beim Schließen verloren.
      </p>
    )
  if (s.state === 'off') return null
  if (s.state === 'out')
    return (
      <p className="note">
        Deine Anmeldung ist abgelaufen. Du kannst weiterlernen
        {s.open ? `, ${s.open} Einträge liegen nur auf diesem Gerät` : ''}.{' '}
        <a className="lc" href={login()}>
          Neu anmelden
        </a>
      </p>
    )
  return (
    <p className={`sm ${s.state === 'error' ? 'err' : 'mu'}`}>
      {s.state === 'busy'
        ? 'Wird gesichert …'
        : s.state === 'error'
          ? s.msg
          : s.open
            ? `${s.open} Antworten noch nicht gesichert`
            : 'Alles gesichert'}
      {s.at && s.state !== 'busy'
        ? `, zuletzt ${new Date(s.at).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}`
        : ''}
      {s.rejected
        ? `. ${s.rejected} Einträge kann der Server nicht speichern, sie bleiben auf diesem Gerät`
        : ''}
    </p>
  )
}
