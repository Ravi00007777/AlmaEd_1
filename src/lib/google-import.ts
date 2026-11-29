import type { GoogleEvent } from '@/lib/google-calendar';

// Admin → Calendar → "Import classes from Google": events that were already in the admin's
// connected Google calendar (personalEvents) become classes. Pure, so it's tested; the page and
// importGoogleClasses (admin/calendar/actions.ts) do the reading and writing.

export type ImportRow = { eventId: string; scheduledAt: Date; title: string; batchId: string | null; meetLink: string | null };

/**
 * Events that can be classes (a set start time: all-day ones are left out), soonest first, each
 * with a batch guessed from its title: the longest batch name the title contains.
 */
export function importRows(events: GoogleEvent[], batches: { id: string; name: string }[]): ImportRow[] {
  const longestFirst = batches.filter((b) => b.name.trim()).sort((a, b) => b.name.length - a.name.length);
  return events
    .filter((e) => !e.allDay)
    .map((e) => {
      const title = e.title.trim();
      const batch = longestFirst.find((b) => title.toLowerCase().includes(b.name.trim().toLowerCase()));
      return {
        eventId: e.id,
        scheduledAt: e.start,
        title,
        batchId: batch?.id ?? null,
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
