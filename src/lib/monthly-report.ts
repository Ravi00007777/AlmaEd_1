// The monthly progress report to a student's parents (admin → Reports): the month's facts, and a
// draft written from those numbers only (never anything the child typed), which admin edits before
// sending. ponytail: the draft is written by code, not Gemini (free key ~20 a day, and it keeps the
// child's data on our side); have Gemini reword it if the wording ever matters more.

export type ReportFacts = {
  classesHeld: number;
  marked: number;
  attended: number;
  topics: string[];
  puzzlesSolved: number;
  roomsDone: number;
  doubtsAsked: number;
  // The ideas they slipped on most in the games, as words, most first.
  slips: string[];
};

/** The IST month "2026-10" as [start, end) instants. */
export function monthRange(month: string): [Date, Date] {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const IST = 330 * 60000;
  return [new Date(Date.UTC(y, m - 1, 1) - IST), new Date(Date.UTC(y, m, 1) - IST)];
}

/** "October 2026". */
export const monthLabel = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-IN', { timeZone: 'UTC', month: 'long', year: 'numeric' });

/** Last month in IST, "2026-10", the one a report is usually for. */
export function lastMonth(now = new Date()): string {
  const ist = new Date(now.getTime() + 330 * 60000);
  const d = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() - 1, 1));
  return d.toISOString().slice(0, 7);
}

export function reportDraft(firstName: string, month: string, f: ReportFacts): string {
  const lines: string[] = [];
  if (f.classesHeld) {
    lines.push(
      f.marked
        ? `In ${monthLabel(month)}, ${firstName} attended ${f.attended} of ${f.marked} classes${f.attended === f.marked ? ' - full attendance, well done!' : '.'}`
        : `In ${monthLabel(month)}, ${firstName}'s batch had ${f.classesHeld} class${f.classesHeld === 1 ? '' : 'es'}.`,
    );
    if (f.topics.length) lines.push(`Topics covered: ${f.topics.join(', ')}.`);
  } else {
    lines.push(`${firstName} had no live classes in ${monthLabel(month)}.`);
  }
  const practice = f.puzzlesSolved + f.roomsDone + f.doubtsAsked;
  if (practice) {
    const bits = [
      f.puzzlesSolved && `solved ${f.puzzlesSolved} game round${f.puzzlesSolved === 1 ? '' : 's'}`,
      f.roomsDone && `finished ${f.roomsDone} room${f.roomsDone === 1 ? '' : 's'} of Almo's Big Day`,
      f.doubtsAsked && `asked ${f.doubtsAsked} doubt${f.doubtsAsked === 1 ? '' : 's'} in the AI class`,
    ].filter(Boolean);
    lines.push(`In the AI classes and games, ${firstName} ${bits.join(', ')}.`);
  } else {
    lines.push(`${firstName} didn't use the AI classes and games this month; 15 minutes a few times a week would help keep fractions fresh.`);
  }
  if (f.slips.length) lines.push(`Something to keep practising: "${f.slips[0]}". We will keep working on it in class.`);
  if (f.marked && f.attended < f.marked) lines.push(`Regular attendance will help ${firstName} keep up; please let us know if a class time is difficult.`);
  return lines.join('\n\n');
}
