// The weekly progress message to a student's parents (Admin → Parent updates): drafted from the
// week's numbers, edited and approved by a mentor, then sent to the student's WhatsApp group by the
// relay (CRM_GoWa src/parent-updates.js). Pure, so it is tested without a database.
// Rows live in ai_class_summaries (one a student a week): status 'draft' → 'send' (approved, for the
// relay) → 'sending' → 'sent'. ('approved' is the AI general classes page's own, never sent.)

export const UPDATE_STATUS = { draft: 'draft', send: 'send', sending: 'sending', sent: 'sent' } as const;

export type WeekStats = {
  liveClasses: number; // the student's batches' classes held this week
  teachers: string[]; // their teachers' first names
  gameRounds: number;
  firstTry: number | null; // share of game rounds right first time
  aiDoubts: number;
  teacherDoubts: number; // doubts sent to their teacher
  check?: { pre?: number; post?: number }; // the Fractions check, out of 5
};

const and = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

/** "20–26 Oct": the week (Monday to Sunday) starting at `monday`. */
export function weekLabel(monday: Date) {
  const end = new Date(monday.getTime() + 6 * 86_400_000);
  const day = (d: Date) => d.toLocaleDateString('en-IN', { timeZone: 'UTC', day: 'numeric' });
  const month = (d: Date) => d.toLocaleDateString('en-IN', { timeZone: 'UTC', month: 'short' });
  return month(monday) === month(end) ? `${day(monday)}–${day(end)} ${month(end)}` : `${day(monday)} ${month(monday)}–${day(end)} ${month(end)}`;
}

/** The message's first draft, for a mentor to edit. Only what happened is mentioned. */
export function parentUpdateDraft(firstName: string, week: string, s: WeekStats): string {
  const lines: string[] = [];
  if (s.liveClasses) lines.push(`• Live classes: ${s.liveClasses}${s.teachers.length ? `, with ${and(s.teachers)}` : ''}`);
  if (s.gameRounds)
    lines.push(`• AI fraction games: ${s.gameRounds} ${s.gameRounds === 1 ? 'round' : 'rounds'}${s.firstTry !== null ? `, ${Math.round(s.firstTry * 100)}% right first try` : ''}`);
  const doubts = s.aiDoubts + s.teacherDoubts;
  if (doubts) lines.push(`• Doubts asked: ${doubts}`);
  if (s.check?.pre !== undefined && s.check.post !== undefined) lines.push(`• Fractions check: ${s.check.pre}/5 before the class, ${s.check.post}/5 after`);
  else if (s.check?.pre !== undefined) lines.push(`• Fractions check: ${s.check.pre}/5 before starting the class`);

  if (!lines.length)
    return `Weekly update for ${firstName} (${week})\n${firstName} was not in class or the AI classes this week. A short session or two next week will help keep the learning going.\n— Team AlmaEd`;
  const cheer =
    s.check?.post !== undefined && s.check.pre !== undefined && s.check.post > s.check.pre
      ? 'Wonderful progress this week!'
      : s.firstTry !== null && s.firstTry >= 0.7
        ? 'Great work this week! Keep it up.'
        : 'Good effort this week! Practice makes it easier.';
  return `Weekly update for ${firstName} (${week}) 🌟\n${lines.join('\n')}\n${cheer}\n— Team AlmaEd`;
}
