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

// Who may approve a request without admin: the other side of the class. The teacher for a
// student's request; for a teacher's request, the student of a one-to-one batch (a group batch
// needs admin). Admin always may. A student admin marked "admin approves" sends every request of
// their classes to admin.
export function canDecide(
  viewer: { role: string; id: string },
  req: { requestedByRole: string; teacherId: string; studentIds: string[] },
  { adminOnly, noScheduling }: { adminOnly: Set<string>; noScheduling: boolean },
) {
  if (viewer.role === 'ADMIN') return true;
  if (noScheduling || req.studentIds.some((id) => adminOnly.has(id))) return false;
  if (viewer.role === 'TEACHER') return req.requestedByRole === 'STUDENT' && req.teacherId === viewer.id;
  if (viewer.role === 'STUDENT') return req.requestedByRole === 'TEACHER' && req.studentIds.length === 1 && req.studentIds[0] === viewer.id;
  return false;
}
