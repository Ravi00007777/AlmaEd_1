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
    } else if (row.hash !== w.hash || (row.calendarId !== null && row.calendarId !== w.calendarId)) {
      // A row for another calendar (say the one before a reconnect) has no event where it should
      // be, however unchanged the class: the put makes it there.
      ops.push({ op: { kind: 'put', row, want: w }, rank: w.ended ? 3 : 1, at });
    }
  }
  return ops.sort((a, b) => a.rank - b.rank || a.at - b.at).map((o) => o.op);
}

/**
 * More class events deleted in one look at Google than an admin deletes by hand: the calendar
 * itself going (deleted in Google, or a disconnect finishing), so none of them cancels its class.
 * ponytail: a fixed 3; an admin who really deletes 4+ classes at once cancels them in AlmaEd.
 */
export const calendarWiped = (changes: { eventId: string; cancelled: boolean }[], classEvents: Set<string>) =>
  changes.filter((c) => c.cancelled && classEvents.has(c.eventId)).length > 3;

export type GoogleEdit = { kind: 'cancel' } | { kind: 'move'; to: Date } | { kind: 'restore' } | null;

/** How many days ahead classes are in calendars (syncCalendar's window). */
// ponytail: a rolling 30-day window; widen it if people want the whole term in their calendar.
export const WINDOW_DAYS = 30;

/**
 * What an edit in an admin's "AlmaED classes" calendar asks of AlmaEd: deleted → cancel the class,
 * dragged → move it. Only for a class still ahead; one that can't go there (moved into the past, or
 * made all-day) is put back. A change that isn't to the time (the title, say) is left alone.
 *
 * AlmaEd's own writes come back from Google as changes too, and are told apart exactly, never by timing:
 * - Time: `stamp` is the start AlmaEd last wrote into the event (its extendedProperties, which a drag
 *   in Google leaves alone). A start still equal to it is AlmaEd's, even when the class has moved
 *   since and that push is still to go. An event without a stamp (written before stamps) is left alone
 *   until the next push stamps it.
 * - Delete: AlmaEd deletes a scheduled class's event only once the class has left the window (moved
 *   further ahead). So a scheduled class within the window that comes back deleted was deleted in Google,
 *   whatever order AlmaEd's own delete and its row went in (a push between them, or a crash). Near the
 *   window's end (a day's margin, as the window moves on) a delete is put back instead, never a cancel.
 */
export function googleEdit(
  change: { cancelled: boolean; start: Date | null; stamp: Date | null },
  cls: { status: string; scheduledAt: Date; live: boolean } | null,
  now = new Date(),
): GoogleEdit {
  if (!cls?.live || cls.status !== 'SCHEDULED' || classEnded(cls, now)) return null;
  if (cls.scheduledAt.getTime() > now.getTime() + (WINDOW_DAYS - 1) * 864e5) return change.cancelled ? { kind: 'restore' } : null;
  if (change.cancelled) return { kind: 'cancel' };
  if (!change.stamp || change.start?.getTime() === change.stamp.getTime()) return null;
  if (!change.start || change.start <= now) return { kind: 'restore' };
  return change.start.getTime() === cls.scheduledAt.getTime() ? null : { kind: 'move', to: change.start };
}
