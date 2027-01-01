// Tägliche Erinnerung als Kalendereintrag. Das klappt auf jedem Gerät ohne Mitteilungsdienst.
const two = (n: number) => String(n).padStart(2, '0')
export function calendar(time: string, now = new Date()) {
  const [h, m] = time.split(':').map(Number)
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m)
  if (start <= now) start.setDate(start.getDate() + 1)
  const day = `${start.getFullYear()}${two(start.getMonth() + 1)}${two(start.getDate())}`,
    stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Hanzi//Erinnerung//DE',
    'BEGIN:VEVENT',
    'UID:hanzi-erinnerung',
    `DTSTAMP:${stamp}`,
    `DTSTART:${day}T${two(h)}${two(m)}00`, // ohne Zeitzone: gilt dort, wo man gerade ist
    'DURATION:PT15M',
    'RRULE:FREQ=DAILY',
    'SUMMARY:Chinesisch lernen',
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Chinesisch lernen',
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}
