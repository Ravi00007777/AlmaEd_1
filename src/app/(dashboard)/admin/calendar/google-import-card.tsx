import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Input, Select, SubmitButton } from '@/components/form';
import { formatIstDayLabel, formatIstTime } from '@/lib/ist';
import { fetchGoogleEvents, importConfigured, importEmail, importRows, type ImportRow } from '@/lib/google-import';
import { disconnectGoogleImport, importGoogleClasses } from './actions';

// Results of Verify, sent back by /api/google-calendar/callback as ?calendar=.
const NOTES: Record<string, string> = {
  connected: 'Email verified. Press Fetch classes to see what is in its calendar.',
  failed: 'Could not verify with Google. Try again.',
  scope: 'On Google’s screen, tick the box that lets AlmaEd see your calendars, then try again.',
  'wrong-account': 'You signed in to a different Google account than the email you typed. Try again and pick that account.',
  'bad-email': 'Type a full email address, like name@gmail.com.',
  'not-configured': 'Google isn’t set up on the server yet (GOOGLE_CLIENT_ID/SECRET and GOOGLE_TOKEN_KEY).',
};

/**
 * Admin → Calendar: verify a Gmail, fetch the upcoming events of its calendars, tick the ones that
 * are classes (the batch is guessed from the title), import. See lib/google-import.ts.
 */
export async function GoogleImportCard({
  batches,
  fetchNow,
  note,
  imported,
  skipped,
}: {
  batches: { id: string; name: string }[];
  fetchNow: boolean;
  note?: string;
  imported?: string;
  skipped?: string;
}) {
  const configured = importConfigured();
  const email = configured ? await importEmail() : null;

  let rows: ImportRow[] | null = null;
  let error: string | null = null;
  if (email && fetchNow) {
    try {
      const events = await fetchGoogleEvents();
      if (events) rows = importRows(events, batches);
      else error = 'Google no longer allows AlmaEd to read that calendar. Verify the email again.';
    } catch (err) {
      console.error('[google-import]', err);
      error = 'Google didn’t answer. Press Fetch classes again in a minute.';
    }
  }
  // Events that are already a class in their guessed batch start unticked.
  const existing = rows?.length
    ? await prisma.class.findMany({
        where: { scheduledAt: { in: rows.map((r) => r.scheduledAt) }, status: { notIn: ['CANCELLED', 'REMOVED'] } },
        select: { batchId: true, scheduledAt: true },
      })
    : [];
  const have = new Set(existing.map((c) => `${c.batchId}|${c.scheduledAt.getTime()}`));

  const added = Number(imported);
  const notAdded = Number(skipped) || 0;
  const message =
    imported !== undefined
      ? `Imported ${added} class${added === 1 ? '' : 'es'}.${notAdded ? ` ${notAdded} not added: already in AlmaEd, in the past, or no batch picked.` : ''}${added ? ' A teacher with two classes within an hour shows under Clashes above.' : ''}`
      : note && NOTES[note];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Import from Google Calendar</CardTitle>
        <CardDescription>
          Bring in classes already scheduled in a Google Calendar. AlmaEd only reads that calendar and never changes it.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        {message && <p className="font-medium text-ink">{message}</p>}
        {!configured ? (
          <p className="text-ink-subtle">{NOTES['not-configured']}</p>
        ) : !email ? (
          <form action="/api/google-calendar/connect" className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="for" value="import" />
            <label className="flex flex-col gap-1">
              Gmail that has your classes
              <Input type="email" name="email" required placeholder="name@gmail.com" autoComplete="email" className="w-72 max-w-full" />
            </label>
            <button type="submit" className={buttonVariants({ variant: 'primary', size: 'sm' })}>
              Verify with Google
            </button>
          </form>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-ink">
              {email} <Badge variant="success">Verified</Badge>
            </span>
            <Link href="/admin/calendar?fetch=1" className={buttonVariants({ variant: 'primary', size: 'sm' })}>
              Fetch classes
            </Link>
            <form action={disconnectGoogleImport}>
              <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
                Use another email
              </button>
            </form>
          </div>
        )}
        {error && <p className="font-medium text-danger">{error}</p>}
        {rows && rows.length === 0 && <p className="text-ink-subtle">No events with a start time in the next 90 days.</p>}
        {rows && rows.length > 0 && (
          <form action={importGoogleClasses} className="flex flex-col gap-3">
            <p className="text-ink-subtle">
              Tick the events that are classes and check each one’s batch (guessed from the event title). Nothing is added until you press Import.
            </p>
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
                      <tr key={i}>
                        <td className="py-2 pr-3">
                          <input type="checkbox" name="pick" value={i} defaultChecked={!!r.batchId && !already} aria-label={`Import ${r.title || 'event'}`} />
                          <input type="hidden" name={`at-${i}`} value={r.scheduledAt.toISOString()} />
                          <input type="hidden" name={`title-${i}`} value={r.title} />
                          {r.meetLink && <input type="hidden" name={`meet-${i}`} value={r.meetLink} />}
                        </td>
                        <td className="whitespace-nowrap pr-3">
                          {formatIstDayLabel(r.scheduledAt)}, {formatIstTime(r.scheduledAt)}
                        </td>
                        <td className="pr-3">
                          <span className="text-ink">{r.title || '(no title)'}</span>{' '}
                          <span className="text-xs text-ink-subtle">
                            · {r.calendar}
                            {already ? ' · already in AlmaEd' : ''}
                          </span>
                        </td>
                        <td className="py-2">
                          <Select name={`batch-${i}`} defaultValue={r.batchId ?? ''} aria-label="Batch">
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
