import { classEnded } from './class-status';

/** An event one calendar should have: the batch calendar (userId '') or a person's own. */
export type Want = {
  key: string; // `${classId}:${userId}`
  classId: string;
  batchId: string;
  userId: string;
  calendarId: string;
  scheduledAt: Date;
  ended: boolean;
  event: unknown;
  hash: string;
};

/** A CalendarEvent row, with its class as it is now (null once the class was deleted). */
export type Have = {
  id: string;
  classId: string;
  userId: string;
  calendarId: string | null;
  eventId: string;
  hash: string;
  cls: { status: string; scheduledAt: Date; batchId: string } | null;
};

export type Op = { kind: 'delete'; row: Have } | { kind: 'put'; row: Have; want: Want } | { kind: 'create'; want: Want };

/**
 * What to send Google, most urgent first: removals, then changes to classes still ahead, then new
 * classes (soonest first), then marking finished classes as ended. A class that took place stays in
 * calendars as history; an event nobody wants any more (class cancelled, removed, deleted, moved
 * out of the window, or the person left the batch) goes.
 */
export function plan(want: Want[], have: Have[], now = new Date()): Op[] {
  const haveBy = new Map(have.map((r) => [`${r.classId}:${r.userId}`, r]));
  const wanted = new Set(want.map((w) => w.key));
  const ops: { op: Op; rank: number; at: number }[] = [];
  for (const row of have) {
    if (wanted.has(`${row.classId}:${row.userId}`)) continue;
    if (row.cls && classEnded(row.cls, now)) continue;
    ops.push({ op: { kind: 'delete', row }, rank: 0, at: 0 });
  }
  for (const w of want) {
    const row = haveBy.get(w.key);
    const at = w.scheduledAt.getTime();
    if (!row) {
      if (!w.ended) ops.push({ op: { kind: 'create', want: w }, rank: 2, at });
    } else if (row.hash !== w.hash) {
      ops.push({ op: { kind: 'put', row, want: w }, rank: w.ended ? 3 : 1, at });
    }
  }
  return ops.sort((a, b) => a.rank - b.rank || a.at - b.at).map((o) => o.op);
}
