// A batch's upcoming classes as an iCalendar (.ics) file, so anyone can add them to Google
// Calendar, Apple Calendar or Outlook without AlmaEd needing access to their account. Each class
// keeps the same UID, so importing a newer file updates the events instead of duplicating them.

type IcsClass = { id: string; scheduledAt: Date; topic: string | null; meetLink: string };

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
// Text values escape backslash, semicolon, comma and newlines (RFC 5545 §3.3.11).
const text = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
// Lines longer than 75 octets are folded with CRLF + space (RFC 5545 §3.1).
function fold(line: string) {
  const out: string[] = [];
  let rest = line;
  while (Buffer.byteLength(rest, 'utf8') > 75) {
    let cut = 75;
    while (Buffer.byteLength(rest.slice(0, cut), 'utf8') > 75) cut--;
    out.push(rest.slice(0, cut));
    rest = ' ' + rest.slice(cut);
  }
  out.push(rest);
  return out.join('\r\n');
}

export function batchCalendar(batchName: string, classes: IcsClass[], minutes = 60) {
  const now = stamp(new Date());
  const events = classes.flatMap((c) => {
    const summary = `${batchName}${c.topic ? `: ${c.topic}` : ''}`;
    return [
      'BEGIN:VEVENT',
      `UID:class-${c.id}@almaed`,
      `DTSTAMP:${now}`,
      `DTSTART:${stamp(c.scheduledAt)}`,
      `DTEND:${stamp(new Date(c.scheduledAt.getTime() + minutes * 60e3))}`,
      `SUMMARY:${text(summary)}`,
      `DESCRIPTION:${text(`${c.topic ? `Topic: ${c.topic}\n` : ''}Join on Google Meet: ${c.meetLink}\n\nTeam AlmaED`)}`,
      `LOCATION:${text(c.meetLink)}`,
      `URL:${c.meetLink}`,
      // Reminders 3 hours and 30 minutes before. Apple Calendar and Outlook use these; Google
      // Calendar applies its own default notifications on import instead.
      ...[['PT3H', 'in 3 hours'], ['PT30M', 'in 30 minutes']].flatMap(([when, label]) => [
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${text(`${summary} starts ${label}`)}`,
        `TRIGGER:-${when}`,
        'END:VALARM',
      ]),
      'END:VEVENT',
    ];
  });
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AlmaEd//Classes//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${text(`AlmaEd: ${batchName}`)}`,
    'X-WR-TIMEZONE:Asia/Kolkata',
    ...events,
    'END:VCALENDAR',
  ]
    .map(fold)
    .join('\r\n') + '\r\n';
}
