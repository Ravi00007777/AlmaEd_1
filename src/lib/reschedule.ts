// Rescheduling a class: a student or teacher asks for a new time; the batch's teacher (for a
// student's request) or admin approves, and the class moves.
export const MIN_NOTICE_HOURS = 12;
export const MAX_DAYS_AHEAD = 60;
const HOUR = 3600e3;

// The IST weekday and "HH:MM" of an instant, to compare with weekly slots and free hours.
export const istSlot = (d: Date) => {
  const ist = new Date(d.getTime() + 330 * 60e3);
  return { weekday: ist.getUTCDay(), time: ist.toISOString().slice(11, 16) };
};

// Why a move can't be asked for, or null. `clashes`: the teacher's other classes (each an hour).
// `rules`: admin's notice and booking window (Admin → Reschedules), else the defaults.
export function rescheduleProblem({
  now,
  from,
  to,
  clashes,
  rules = { noticeHours: MIN_NOTICE_HOURS, daysAhead: MAX_DAYS_AHEAD },
}: {
  now: Date;
  from: Date;
  to: Date;
  clashes: Date[];
  rules?: { noticeHours: number; daysAhead: number };
}) {
  const h = rules.noticeHours;
  const notice = now.getTime() + h * HOUR;
  if (from.getTime() < notice) return `Too late to move this class: ask at least ${h} hour${h === 1 ? '' : 's'} before it starts.`;
  if (Number.isNaN(to.getTime())) return 'Pick a new date and time.';
  if (to.getTime() < notice) return `Pick a time at least ${h} hour${h === 1 ? '' : 's'} from now.`;
  if (to.getTime() > now.getTime() + rules.daysAhead * 24 * HOUR) return `Pick a time within the next ${rules.daysAhead} days.`;
  if (to.getTime() === from.getTime()) return 'That is the class’s current time.';
  if (clashes.some((c) => Math.abs(c.getTime() - to.getTime()) < HOUR)) return 'The teacher has another class at that time.';
  return null;
}

// Every request, a teacher's or a student's, is approved by admin in Admin → Reschedules.
