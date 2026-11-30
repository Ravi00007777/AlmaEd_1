import type { GoogleEvent } from '@/lib/google-calendar';

// Google events becoming AlmaEd classes. Pure, so it's tested; the callers do the reading and writing:
// - Admin → Calendar → "Import classes from Google": events already in the admin's main calendar
//   (personalEvents), picked by hand (google-import-card.tsx, importGoogleClasses).
// - A new event the admin adds in their "AlmaED classes" calendar becomes a class by itself
//   (newClassFromGoogle, run by pullGoogleChanges in google-pull.ts). Not in a main calendar, which
//   has the admin's own events too: new events there are brought in with the import.
// - A class going into an admin's main calendar takes the event already there for it (adoptable).

/** The batch an event is for: the longest batch name its title contains, any case. */
export function guessBatch<B extends { name: string }>(title: string, batches: B[]): B | null {
  const lower = title.toLowerCase();
  return (
    batches
      .filter((b) => b.name.trim())
      .sort((a, b) => b.name.length - a.name.length)
      .find((b) => lower.includes(b.name.trim().toLowerCase())) ?? null
  );
}

export type ImportRow = { eventId: string; scheduledAt: Date; title: string; batchId: string | null; meetLink: string | null };

/** Events that can be classes (a set start time: all-day ones are left out), soonest first, each with its guessed batch. */
export function importRows(events: GoogleEvent[], batches: { id: string; name: string }[]): ImportRow[] {
  return events
    .filter((e) => !e.allDay)
    .map((e) => {
      const title = e.title.trim();
      return {
        eventId: e.id,
        scheduledAt: e.start,
        title,
        batchId: guessBatch(title, batches)?.id ?? null,
        meetLink: e.meet?.startsWith('https://') ? e.meet : null,
      };
    })
    .sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());
}

/** The class topic: the event title without the batch's name ("Class 5 Maths - Fractions" → "Fractions"). */
export function importTopic(title: string, batchName: string): string | null {
  const name = batchName.trim();
  const at = title.toLowerCase().indexOf(name.toLowerCase());
  const rest = at < 0 ? title : title.slice(0, at) + title.slice(at + name.length);
  return rest.replace(/^[\s\-–—:|·,]+|[\s\-–—:|·,]+$/g, '').replace(/\s{2,}/g, ' ').slice(0, 200) || null;
}

// Titles AlmaEd itself gives class events (eventFor in google-calendar.ts), so its own events are
// never taken for new ones, even if one comes back before AlmaEd has noted its id.
const OURS = /^(✓ Ended · )?AlmaED (Class|Test)\b/;

/**
 * A new event in the admin's "AlmaED classes" calendar: the class to add for it, or why not (shown
 * in Activity), or null to pass over it quietly (AlmaEd's own event, or one with no title yet).
 */
export function newClassFromGoogle<B extends { id: string; name: string; meetLink: string }>(
  e: { title: string; start: Date | null; meet?: string; repeating: boolean },
  batches: B[],
  now = new Date(),
): { batch: B; scheduledAt: Date; topic: string | null; meetLink: string | null } | { why: string } | null {
  if (!e.title || OURS.test(e.title)) return null;
  if (e.repeating) return { why: 'repeating events aren’t added; add a weekly class on the batch page' };
  if (!e.start) return { why: 'it has no start time (all-day)' };
  if (e.start <= now) return { why: 'it is in the past' };
  const batch = guessBatch(e.title, batches);
  if (!batch) return { why: 'its title has no batch name' };
  const meet = e.meet?.startsWith('https://') && e.meet !== batch.meetLink ? e.meet : null;
  return { batch, scheduledAt: e.start, topic: importTopic(e.title, batch.name), meetLink: meet };
}

/**
 * The event already in an admin's main calendar that is this class's, so the class takes it instead
 * of a copy being made: one AlmaEd marked with this class, else a timed one at the same time whose
 * title is for this batch (guessBatch over every batch, so "Maths 2" isn't taken for "Maths"),
 * never a whole weekly series (the list has each date as its own event). taken: events already some class's.
 */
export function adoptable(
  cls: { id: string; batchId: string; scheduledAt: Date },
  events: { id: string; start: Date; allDay: boolean; title: string; classId?: string; mine: boolean }[],
  taken: Set<string>,
  batches: { id: string; name: string }[],
): string | null {
  // Only the account's own events: one it was invited to can't be moved or deleted from it.
  const free = events.filter((e) => e.mine && !taken.has(e.id));
  const at = cls.scheduledAt.getTime();
  return (
    free.find((e) => e.classId === cls.id) ??
    free.find((e) => !e.classId && !e.allDay && e.start.getTime() === at && guessBatch(e.title, batches)?.id === cls.batchId)
  )?.id ?? null;
}
