// Pure date maths for weekly classes, in IST. India has no daylight saving, so a fixed
// +05:30 offset is exact.

const IST_MS = 330 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** How far ahead weekly classes are created; they roll forward every time generation runs. */
export const WEEKS_AHEAD = 4;

/**
 * The start times (as real instants) of a weekly slot - weekday 0-6 and "HH:MM", both in IST -
 * that fall after `from` and within the next `weeks` weeks.
 */
export function weeklyOccurrences(weekday: number, time: string, from: Date, weeks = WEEKS_AHEAD): Date[] {
  const [hh, mm] = time.split(':').map(Number);
  const nowIst = new Date(from.getTime() + IST_MS);
  const todayIst = Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), nowIst.getUTCDate());
  const daysUntil = (weekday - nowIst.getUTCDay() + 7) % 7;

  const out: Date[] = [];
  for (let week = 0; week <= weeks; week++) {
    const startUtc = todayIst + (daysUntil + week * 7) * DAY_MS + (hh! * 60 + mm!) * 60 * 1000 - IST_MS;
    if (startUtc > from.getTime() && startUtc <= from.getTime() + weeks * 7 * DAY_MS) out.push(new Date(startUtc));
  }
  return out;
}

/**
 * The slot classes still to make: a time its batch already has a class at (a one-off, one imported
 * from Google or synced from the sheet, in any status) is left to that class, so there are never two.
 */
export function untaken<R extends { batchId: string; scheduledAt: Date }>(rows: R[], taken: { batchId: string; scheduledAt: Date }[]): R[] {
  const have = new Set(taken.map((c) => `${c.batchId}|${c.scheduledAt.getTime()}`));
  return rows.filter((r) => !have.has(`${r.batchId}|${r.scheduledAt.getTime()}`));
}
