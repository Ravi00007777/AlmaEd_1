import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { Select, SubmitButton } from '@/components/form';
import { formatIstDayLabel, formatIstTime } from '@/lib/ist';
import { personalEvents } from '@/lib/google-calendar';
import { importRows, PAST_DAYS, type ImportRow } from '@/lib/google-import';
import { importGoogleClasses } from './actions';

// A year ahead, every page. A repeating event comes in as each of its dates (one-off classes).
// ponytail: repeating events as copies; turn a series into a weekly slot if people want it to run on.
const DAYS = 365;

/**
 * Admin → Calendar → "Import classes from Google" (?import=1): the connected account's upcoming
 * events, each with a batch guessed from its title; the ticked ones become classes. See
 * lib/google-import.ts.
 */
export async function GoogleImportCard({ userId, email, batches, past = false }: { userId: string; email: string; batches: { id: string; name: string }[]; past?: boolean }) {
  let rows: ImportRow[] | null = null;
  let error: string | null = null;
  // Events the account was invited to (not its own) can't be moved or deleted from it, so a class
  // made from one gets its own event beside it.
  const own = new Set<string>();
  try {
    // past: the last PAST_DAYS too, for classes that were only in Google then (or are there twice).
    const events = await personalEvents(userId, new Date(Date.now() - (past ? PAST_DAYS : 0) * 864e5), new Date(Date.now() + DAYS * 864e5));
    // Events that already are classes' (AlmaEd's, or linked by an earlier import) aren't listed.
    const linked = new Set((await prisma.calendarEvent.findMany({ where: { userId }, select: { eventId: true } })).map((r) => r.eventId));
    const open = events?.filter((e) => !e.classId && !linked.has(e.id));
    for (const e of open ?? []) if (e.mine) own.add(e.id);
    if (open) rows = importRows(open, batches);
    else error = 'Can’t read this account’s events. Connect again and allow AlmaEd to see your calendar events.';
  } catch (err) {
    console.error('[google-import]', err);
    error = 'Google didn’t answer. Try again in a minute.';
  }
  // Events that are already a class in their guessed batch start unticked.
  const existing = rows?.length
    ? await prisma.class.findMany({
        where: { scheduledAt: { in: rows.map((r) => r.scheduledAt) }, status: { notIn: ['CANCELLED', 'REMOVED'] } },
        select: { batchId: true, scheduledAt: true },
      })
    : [];
  const have = new Set(existing.map((c) => `${c.batchId}|${c.scheduledAt.getTime()}`));

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>Import classes from Google</CardTitle>
          <CardDescription>
            Events in {email} over the next {DAYS} days{past ? ` and the last ${PAST_DAYS}` : ''}. Tick the ones that are classes and check each one’s batch (guessed from the event title). Nothing is
            added until you press Import. A past one already a class in AlmaEd is joined to it, which removes the double in both calendars.{' '}
            {!past && (
              <Link href="/admin/calendar?import=1&past=1" className="font-medium text-primary-600 hover:underline">
                Show the last {PAST_DAYS} days too
              </Link>
            )}
          </CardDescription>
        </div>
        <Link href="/admin/calendar" className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'flex-none' })}>
          Close
        </Link>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {error && <p className="font-medium text-warning">{error}</p>}
        {rows && rows.length === 0 && <p className="text-ink-subtle">No events with a start time in the next {DAYS} days.</p>}
        {rows && rows.length > 0 && (
          <form action={importGoogleClasses} className="flex flex-col gap-3">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="text-xs text-ink-subtle">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Import</th>
                    <th className="pr-3 font-medium">When (IST)</th>
                    <th className="pr-3 font-medium">Event</th>
                    <th className="font-medium">Batch</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((r, i) => {
                    const already = !!r.batchId && have.has(`${r.batchId}|${r.scheduledAt.getTime()}`);
                    return (
                      <tr key={r.eventId}>
                        <td className="py-2 pr-3">
                          <input type="checkbox" name="pick" value={i} defaultChecked={!!r.batchId && !already} aria-label={`Import ${r.title}`} />
                          <input type="hidden" name={`at-${i}`} value={r.scheduledAt.toISOString()} />
                          <input type="hidden" name={`title-${i}`} value={r.title} />
                          {r.meetLink && <input type="hidden" name={`meet-${i}`} value={r.meetLink} />}
                          {own.has(r.eventId) && <input type="hidden" name={`event-${i}`} value={r.eventId} />}
                        </td>
                        <td className="whitespace-nowrap pr-3">
                          {formatIstDayLabel(r.scheduledAt)}, {formatIstTime(r.scheduledAt)}
                        </td>
                        <td className="pr-3">
                          <span className="text-ink">{r.title}</span>
                          {already && <span className="text-xs text-ink-subtle"> · already in AlmaEd</span>}
                        </td>
                        <td className="py-2">
                          <Select name={`batch-${i}`} defaultValue={r.batchId ?? ''} aria-label={`Batch for ${r.title}`}>
                            <option value="">Pick a batch</option>
                            {batches.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.name}
                              </option>
                            ))}
                          </Select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div>
              <SubmitButton>Import ticked classes</SubmitButton>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
