import { classEnded } from './class-status';

/**
 * An admin's connected account is synced in its main calendar ('primary'), where the classes
 * already were before AlmaEd: an imported class keeps its own Google event (no copy), and a class
 * added here is added there. Older connections (and teachers' and students') use an "AlmaED classes"
 * calendar AlmaEd made. In the main calendar AlmaEd only ever changes a class's time or deletes that
 * one date's event, so the admin's own titles, notes and guests stay.
 */
export const MAIN = 'primary';
// The main calendar holds the whole imported year, so it is synced that far ahead.
export const MAIN_WINDOW_DAYS = 400;

/** An event one calendar should have: the batch calendar (userId '') or a person's own. */
export type Want = {
  key: string; // `${classId}:${userId}`
  classId: string;
  batchId: string;
  userId: string;
  calendarId: string;
  scheduledAt: Date;
  ended: boolean;
  event: unknown; // what a new event is made with
  patch?: unknown; // the main calendar: only this is written over an event already there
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
 * out of the window, or the person left the batch) goes. In a main calendar (MAIN) an event goes only
 * when its class was cancelled, removed or deleted: nothing else (a batch archived, the admin's
 * role changing) takes the admin's own events out of their calendar.
 */
export function plan(want: Want[], have: Have[], now = new Date()): Op[] {
  const haveBy = new Map(have.map((r) => [`${r.classId}:${r.userId}`, r]));
  const wanted = new Set(want.map((w) => w.key));
  const ops: { op: Op; rank: number; at: number }[] = [];
  for (const row of have) {
    if (wanted.has(`${row.classId}:${row.userId}`)) continue;
    if (row.cls && classEnded(row.cls, now)) continue;
    if (row.calendarId === MAIN && row.cls && row.cls.status !== 'CANCELLED' && row.cls.status !== 'REMOVED') continue;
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

/** The repeating event a date's event id belongs to (its id less "_" + its start); a one-off's own id. */
export const seriesOfEvent = (eventId: string) => eventId.replace(/_\d{8}(T\d{6}Z)?$/, '');

/**
 * Class events of more repeating events (or one-off events) deleted in one look at Google than an
 * admin deletes by hand: the calendar itself going (deleted in Google, or a disconnect finishing), so
 * none of them cancels its class. Dates of one repeating event count once: that is one event ended
 * or deleted, which does cancel its classes.
 * ponytail: a fixed 3; an admin who really deletes 4+ events at once cancels them in AlmaEd.
 */
export const calendarWiped = (changes: { eventId: string; cancelled: boolean }[], classEvents: Set<string>) =>
  new Set(changes.filter((c) => c.cancelled && classEvents.has(c.eventId)).map((c) => seriesOfEvent(c.eventId))).size > 3;

export type GoogleEdit = { kind: 'cancel' } | { kind: 'move'; to: Date } | { kind: 'restore' } | null;

/** How many days ahead classes are in calendars (syncCalendar's window; MAIN_WINDOW_DAYS in a main one). */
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
 *   In a main calendar AlmaEd never deletes a scheduled class's event (plan), so `windowDays` is
 *   Infinity there: a delete of one, at any distance, is the admin's.
 * A whole weekly series deleted in Google comes back as one event (the series), which is no class's,
 * so it cancels nothing; one date of it deleted comes back as that date's own event, so only that class.
 */
export function googleEdit(
  change: { cancelled: boolean; start: Date | null; stamp: Date | null },
  cls: { status: string; scheduledAt: Date; live: boolean } | null,
  now = new Date(),
  windowDays = WINDOW_DAYS,
): GoogleEdit {
  if (!cls?.live || cls.status !== 'SCHEDULED' || classEnded(cls, now)) return null;
  if (cls.scheduledAt.getTime() > now.getTime() + (windowDays - 1) * 864e5) return change.cancelled ? { kind: 'restore' } : null;
  if (change.cancelled) return { kind: 'cancel' };
  if (!change.stamp || change.start?.getTime() === change.stamp.getTime()) return null;
  if (!change.start || change.start <= now) return { kind: 'restore' };
  return change.start.getTime() === cls.scheduledAt.getTime() ? null : { kind: 'move', to: change.start };
}

/**
 * The events a full list of a calendar (no sync token, singleEvents off) shows gone: not there, or
 * there as deleted. A date of a weekly series is only listed on its own once changed or deleted;
 * otherwise the series stands for it (an instance id is the series id + "_" + its start).
 */
export function missingEvents(eventIds: string[], items: { id: string; cancelled: boolean }[]): string[] {
  const live = new Set(items.filter((e) => !e.cancelled).map((e) => e.id));
  const deleted = new Set(items.filter((e) => e.cancelled).map((e) => e.id));
  return eventIds.filter((id) => !live.has(id) && (deleted.has(id) || !live.has(id.replace(/_[^_]*$/, ''))));
}

/**
 * The daily check (google-pull.ts dailyCheck): a class's event in the admin's main calendar against
 * the class. 'same': in line. 'rewrite': Google has the time AlmaEd last wrote (or nothing stamped
 * yet), so AlmaEd's time is written again. 'apply': changed in Google, by the pull's rules (googleEdit).
 */
export function drift(change: { cancelled: boolean; start: Date | null; stamp: Date | null }, classAt: Date): 'same' | 'rewrite' | 'apply' {
  if (!change.cancelled && change.start?.getTime() === classAt.getTime()) return 'same';
  if (!change.cancelled && (!change.stamp || change.stamp.getTime() === change.start?.getTime())) return 'rewrite';
  return 'apply';
}
