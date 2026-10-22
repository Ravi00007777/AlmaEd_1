// AI general classes: what mentors see about each student, worked out from the stored rows (pure, so
// it is tested without a database), and the weekly parent summary drafted from those numbers only:
// no doubt text, no answers, nothing the child typed.
import type { Concept } from './questions';
import { MASTERED, SECURE } from './mastery';

export type AttemptRow = { studentId: string; conceptId: string; hintLevel: number; solved: boolean; revealed: boolean; misconceptions: string[]; startedAt: Date; finishedAt: Date | null };
export type SessionRow = { studentId: string; startedAt: Date; endedAt: Date | null };
export type TurnRow = { studentId: string; flagged: boolean };

export type Insight = {
  practised: number;
  solved: number;
  // Share of finished questions where a hint (or the solution) was needed.
  hintDependence: number;
  misconceptions: [string, number][];
  minutes: number;
  doubts: number;
  flagged: number;
};

// ponytail: a session left open (tab closed without "end") counts nothing; a session counts at most
// 90 minutes. Upgrade: a last-activity column on the session.
const MAX_SESSION_MIN = 90;

export function insights(studentId: string, attempts: AttemptRow[], sessions: SessionRow[], turns: TurnRow[]): Insight {
  const done = attempts.filter((a) => a.studentId === studentId && (a.solved || a.revealed));
  const counts = new Map<string, number>();
  for (const a of attempts) if (a.studentId === studentId) for (const m of a.misconceptions) counts.set(m, (counts.get(m) ?? 0) + 1);
  const minutes = sessions
    .filter((s) => s.studentId === studentId && s.endedAt)
    .reduce((sum, s) => sum + Math.min((s.endedAt!.getTime() - s.startedAt.getTime()) / 60000, MAX_SESSION_MIN), 0);
  const mine = turns.filter((t) => t.studentId === studentId);
  return {
    practised: done.length,
    solved: done.filter((a) => a.solved).length,
    hintDependence: done.length ? done.filter((a) => a.hintLevel > 0 || a.revealed).length / done.length : 0,
    misconceptions: [...counts].sort((a, b) => b[1] - a[1]),
    minutes: Math.round(minutes),
    doubts: mine.length,
    flagged: mine.filter((t) => t.flagged).length,
  };
}

/** A draft for the parents, for a mentor to edit and approve: never sent automatically. */
export function summaryDraft(firstName: string, week: Insight, mastery: Record<string, number>, concepts: Concept[]): string {
  const strong = concepts.filter((c) => (mastery[c.id] ?? 0) >= MASTERED).map((c) => c.title);
  const working = concepts.filter((c) => mastery[c.id] !== undefined && mastery[c.id]! < SECURE).map((c) => c.title);
  if (!week.practised && !week.minutes) return `${firstName} did not use the AI classes this week. A short session or two next week would help keep fractions fresh.`;
  const lines = [`This week ${firstName} spent about ${week.minutes} minutes in the AI classes and worked through ${week.practised} practice question${week.practised === 1 ? '' : 's'}, getting ${week.solved} right.`];
  if (strong.length) lines.push(`Going well: ${strong.join(', ')}.`);
  if (working.length) lines.push(`Still building: ${working.join(', ')}.`);
  if (week.misconceptions[0]) lines.push(`A common slip this week was "${week.misconceptions[0][0].replace(/-/g, ' ')}"; we will keep practising it.`);
  if (week.practised >= 3) lines.push(week.hintDependence > 0.6 ? `${firstName} often used hints; trying a question first before asking for a hint will help.` : `${firstName} is solving most questions without hints.`);
  return lines.join(' ');
}

/** Monday 00:00 UTC of the week. ponytail: UTC weeks; IST weeks if mentors notice the 5.5 h edge. */
export function weekStart(now = new Date()) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d;
}
