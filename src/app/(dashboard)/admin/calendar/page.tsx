import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { PageHeader } from '@/components/ui/page-header';
import { Input, Select, SubmitButton } from '@/components/form';
import { buttonVariants } from '@/components/ui/button';
import { Calendar, type CalendarEvent } from '@/components/calendar';
import { calendarRange, DAY, inputValue, type CalendarView } from '@/lib/calendar-layout';
import Link from 'next/link';
import { conflicts } from '@/lib/class-conflicts';
import { formatIstDayLabel, formatIstTime } from '@/lib/ist';
import { Card, CardContent, CardDescription } from '@/components/ui/card';
import { ConfirmAction } from '@/components/confirm-action';
import { ExternalLinkIcon, VideoIcon } from '@/components/ui/icons';
import { Fold } from '@/components/ui/fold';
import { cn } from '@/components/ui/cn';
import { CLASS_MINUTES, classEnded } from '@/lib/class-status';
import { personalCalendarConfigured, personalEvents, type GoogleEvent } from '@/lib/google-calendar';
import { MAIN } from '@/lib/calendar-plan';
import { batchEmails, ownEmails, substituteOf } from '@/lib/batch-emails';
import { cancelClass, setClassTaker, updateClassTopic } from '../batches/actions';
import { pullMyGoogleCalendar } from './actions';
import { GoogleImportCard } from './google-import-card';
import { adminWorkspace, liveBatch } from '@/lib/workspace';
import { PLATFORMS, platformOf } from '@/lib/platform';

// import=1 opens "Import classes from Google"; imported/skipped are what the import did.
type Search = { view?: string; date?: string; week?: string; teacher?: string; batch?: string; calendar?: string; import?: string; past?: string; imported?: string; skipped?: string };

// What the Google box says after a connect or disconnect (?calendar=).
const calendarNotes: Record<string, string> = {
  connected: 'Connected. Its main calendar and AlmaEd are being put in step: classes already there are matched, not copied. New class events you add there become classes by themselves; Import classes from it brings in the ones already there.',
  failed: 'Could not connect. Try again, and sign in with the account you typed.',
  'wrong-account': 'Not connected: you signed in to Google with a different account than the one typed. Connect again and choose that account.',
  scope: 'Google was not allowed to change the calendar’s events. Connect again and tick every box.',
  'not-configured': 'Google Calendar is not set up on the server yet (GOOGLE_CLIENT_ID/SECRET and GOOGLE_TOKEN_KEY).',
  disconnected: 'Disconnected: AlmaEd no longer changes that account’s calendar. Events in its main calendar stay as they are.',
};

// Every batch class, test and demo class of a day, week or month, filtered by teacher or batch, plus
// (no filter) the events of the admin's connected Google calendar. A teacher's classes include the
// ones they took for someone else. Demos have their own teachers, so they show only without a
// filter. Clicking a class opens its details, with Join, Move and Cancel; clicking an empty time
// adds a class there, and dragging a class moves it.
export default async function AdminCalendarPage({ searchParams }: { searchParams: Search }) {
  const view: CalendarView = searchParams.view === 'day' || searchParams.view === 'week' || searchParams.view === 'month' ? searchParams.view : 'schedule';
  // ?week= is the old links' Monday.
  const range = calendarRange(view, searchParams.date ?? searchParams.week);
  const start = new Date(range.start);
  const end = new Date(range.start + range.days * DAY);
  const teacher = searchParams.teacher?.slice(0, 40) || undefined;
  const batch = searchParams.batch?.slice(0, 40) || undefined;
  const me = (await auth())!.user.id;
  // The Zoom dashboard: only its own batches' classes (no demos, no personal Google events).
  const zoom = adminWorkspace() === 'zoom';

  const where: Prisma.ClassWhereInput = {
    scheduledAt: { gte: start, lt: end },
    status: { not: 'REMOVED' },
    batch: liveBatch(),
    ...(batch && { batchId: batch }),
    ...(teacher && { OR: [{ batch: { teacherId: teacher } }, { takenById: teacher }] }),
  };
  const [classes, demos, teachers, batches, upcoming, connection] = await Promise.all([
    prisma.class.findMany({
      where,
      select: {
        id: true,
        scheduledAt: true,
        status: true,
        topic: true,
        meetLink: true,
        batchId: true,
        location: { select: { address: true } },
        takenBy: { select: { id: true, name: true, email: true, altEmails: true, isActive: true } },
        batch: {
          select: {
            name: true,
            meetLink: true,
            teacherEmails: true,
            familyEmails: true,
            teacherId: true,
            teacher: { select: { name: true, email: true, altEmails: true } },
            students: { select: { student: { select: { name: true, isActive: true, email: true, altEmails: true } } } },
          },
        },
      },
    }),
    teacher || batch || zoom
      ? []
      : prisma.demoClass.findMany({
          where: { scheduledAt: { gte: start, lt: end } },
          select: { id: true, scheduledAt: true, status: true, studentName: true, student: { select: { name: true } }, teacher: { select: { name: true } } },
        }),
    prisma.user.findMany({ where: { role: 'TEACHER', isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.batch.findMany({ where: liveBatch(), select: { id: true, name: true, meetLink: true }, orderBy: { name: 'asc' } }),
    // Next 30 days, any week shown, for the clash list.
    prisma.class.findMany({
      where: { status: 'SCHEDULED', scheduledAt: { gte: new Date(), lt: new Date(Date.now() + 30 * 864e5) }, batch: liveBatch() },
      select: { id: true, scheduledAt: true, takenById: true, batchId: true, takenBy: { select: { name: true } }, batch: { select: { name: true, teacherId: true, teacher: { select: { name: true } } } } },
    }),
    prisma.googleConnection.findUnique({ where: { userId: me }, select: { email: true, calendarId: true } }),
  ]);
  const clashes = conflicts(upcoming);
  // null: can't read them (permission not given, or Google trouble); the box says so.
  const google: GoogleEvent[] | null = connection
    ? await personalEvents(me, start, end).catch((err) => {
        console.error('[google-calendar] admin events:', err);
        return null;
      })
    : [];
  // In a main calendar the classes' own events are there too: shown once, as the classes.
  const main = connection?.calendarId === MAIN;
  const linked = main ? new Set((await prisma.calendarEvent.findMany({ where: { userId: me }, select: { eventId: true } })).map((r) => r.eventId)) : null;
  const ownEvents = (google ?? []).filter((e) => !linked || (!e.classId && !linked.has(e.id)));
  const now = new Date();

  const classPanel = (c: (typeof classes)[number]) => {
    const isTest = c.topic?.startsWith('Test:') ?? false;
    const topic = c.topic?.replace(/^Test:\s*/, '') || null;
    const link = c.meetLink ?? c.batch.meetLink;
    const address = c.location?.address;
    const ended = classEnded(c, now);
    const status = c.status === 'CANCELLED' ? 'Cancelled' : ended ? 'Ended' : 'Scheduled';
    const students = c.batch.students.filter((s) => s.student.isActive).map((s) => s.student.name);
    // Where this class's reminders and invites go (the batch page's addresses, or the accounts').
    const emails = batchEmails(c.batch);
    // Someone else marked as taking it gets them too, at their own account's emails.
    const sub = substituteOf(c);
    const facts = [
      ['Teacher', sub ? `${sub.name} (for ${c.batch.teacher.name})` : c.batch.teacher.name],
      ['Students', students.join(', ') || '—'],
      ['Teacher email', emails.teacher.join(', ') || '—'],
      ['Substitute email', sub && ownEmails(sub).join(', ')],
      ['Student email', emails.family.join(', ') || '—'],
      ['Topic', topic],
      address ? ['Where', address] : [PLATFORMS[platformOf({ meetLink: link })].short, link],
    ] as const;
    return (
      <div className="flex flex-col gap-4 text-sm">
        <div className="pr-8">
          <p className="text-xs font-medium uppercase tracking-wide text-ink-subtle">
            {isTest ? 'Test' : 'Class'} · {status}
          </p>
          <h2 className="mt-1 text-lg font-semibold text-ink">{c.batch.name}</h2>
          <p className="text-ink-muted">
            {formatIstDayLabel(c.scheduledAt)}, {formatIstTime(c.scheduledAt)} – {formatIstTime(new Date(c.scheduledAt.getTime() + CLASS_MINUTES * 60e3))} IST
          </p>
        </div>
        <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2">
          {facts
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-ink-subtle">{k}</dt>
                <dd className="break-words text-ink">{v}</dd>
              </div>
            ))}
        </dl>
        <div className="flex flex-wrap gap-2">
          {c.status === 'SCHEDULED' && !ended && !address && (
            <a href={link} target="_blank" rel="noreferrer" className={buttonVariants({ size: 'sm' })}>
              <VideoIcon className="h-4 w-4" />
              Join {PLATFORMS[platformOf({ meetLink: link })].short}
            </a>
          )}
          <Link href={`/admin/batches/${c.batchId}`} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            Open batch
          </Link>
        </div>
        {c.status === 'SCHEDULED' && !ended && (
          <div className="flex flex-col items-start gap-3 border-t border-line pt-4">
            {/* The batch page's edit form, with the topic, link and address kept as they are. */}
            <form action={updateClassTopic} className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="classId" value={c.id} />
              <input type="hidden" name="topic" value={c.topic ?? ''} />
              <input type="hidden" name="meetLink" value={link} />
              <input type="hidden" name="address" value={address ?? ''} />
              <label className="flex flex-col gap-1 text-xs font-medium text-ink-muted">
                Move to (IST)
                <Input name="scheduledAt" type="datetime-local" required defaultValue={inputValue(c.scheduledAt.getTime())} />
              </label>
              <SubmitButton>Move</SubmitButton>
            </form>
            {/* Someone else teaching it: they get an invite now and its reminders from then on. */}
            <form action={setClassTaker} className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="classId" value={c.id} />
              <input type="hidden" name="batchId" value={c.batchId} />
              <label className="flex flex-col gap-1 text-xs font-medium text-ink-muted">
                Substitute
                <Select name="teacherId" defaultValue={sub?.id ?? ''}>
                  <option value="">None ({c.batch.teacher.name} teaches)</option>
                  {teachers
                    .filter((t) => t.id !== c.batch.teacherId)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </Select>
              </label>
              <SubmitButton>Save</SubmitButton>
            </form>
            <ConfirmAction
              action={cancelClass}
              fields={{ classId: c.id, batchId: c.batchId }}
              label="Cancel class"
              question="Cancel this class? No reminder goes out. The teacher and students get a cancellation only if it starts within 30 minutes."
              confirmLabel="Yes, cancel"
            />
          </div>
        )}
      </div>
    );
  };

  const googlePanel = (e: GoogleEvent) => (
    <div className="flex flex-col gap-4 text-sm">
      <div className="pr-8">
        <p className="text-xs font-medium uppercase tracking-wide text-ink-subtle">Google Calendar</p>
        <h2 className="mt-1 text-lg font-semibold text-ink">{e.title}</h2>
        <p className="text-ink-muted">
          {formatIstDayLabel(e.start)}, {e.allDay ? 'all day' : `${formatIstTime(e.start)} – ${formatIstTime(e.end)} IST`}
        </p>
      </div>
      {e.location && <p className="break-words text-ink">{e.location}</p>}
      {e.description && <p className="max-h-40 overflow-y-auto whitespace-pre-line text-ink-muted">{e.description}</p>}
      <div className="flex flex-wrap gap-2">
        {e.meet && (
          <a href={e.meet} target="_blank" rel="noreferrer" className={buttonVariants({ size: 'sm' })}>
            <VideoIcon className="h-4 w-4" />
            Join Meet
          </a>
        )}
        {e.link && (
          <a href={e.link} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            Open in Google Calendar
            <ExternalLinkIcon className="h-3.5 w-3.5" />
          </a>
        )}
      </div>
    </div>
  );

  const hour = (d: Date) => ({ start: d.getTime(), end: d.getTime() + CLASS_MINUTES * 60e3 });
  const events: CalendarEvent[] = [
    ...classes.map((c) => ({
      id: c.id,
      ...hour(c.scheduledAt),
      title: c.batch.name,
      detail: [c.takenBy?.name ?? c.batch.teacher.name, c.batch.students.filter((s) => s.student.isActive).map((s) => s.student.name).join(', '), c.topic].filter(Boolean).join(' · '),
      kind: c.topic?.startsWith('Test:') ? ('test' as const) : ('class' as const),
      cancelled: c.status === 'CANCELLED',
      panel: classPanel(c),
      // A class still to come can be dragged to a new time; the rest of its edit form stays as it is.
      ...(c.status === 'SCHEDULED' && !classEnded(c, now) && {
        move: { classId: c.id, topic: c.topic ?? '', meetLink: c.meetLink ?? c.batch.meetLink, address: c.location?.address ?? '' },
      }),
    })),
    ...demos.map((d) => ({
      id: d.id,
      ...hour(d.scheduledAt),
      title: `Demo: ${d.student?.name ?? d.studentName ?? 'student'}`,
      detail: d.teacher.name,
      href: '/admin/demos',
      kind: 'demo' as const,
      cancelled: d.status === 'CANCELLED',
    })),
    // The connected account's own events, only without a filter (they belong to no teacher or batch).
    ...(teacher || batch || zoom ? [] : ownEvents).map((e) => ({
      id: `g-${e.id}`,
      start: e.start.getTime(),
      end: e.end.getTime(),
      title: e.title,
      detail: 'Google Calendar',
      kind: 'google' as const,
      allDay: e.allDay,
      panel: googlePanel(e),
    })),
  ];
  const imported = Number(searchParams.imported) || 0;
  const notAdded = Number(searchParams.skipped) || 0;
  const note =
    calendarNotes[searchParams.calendar ?? ''] ??
    (searchParams.imported === undefined
      ? undefined
      : `Imported ${imported} class${imported === 1 ? '' : 'es'}.${notAdded ? ` ${notAdded} not added: already in AlmaEd, in the past, or no batch picked.` : ''}`);

  // The Google box opens by itself when there's something to do or read there.
  const googleOpen = !connection || !!note || google === null || !main;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Calendar" description="Every class, test and demo. Click a class for its details, an empty time to add a class, or drag a class to move it." />

      {/* At a glance: is Google in step, and does any teacher have two classes at once. */}
      <div className="-mt-1 flex flex-wrap items-center gap-2 text-sm">
        <a href="#google" className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1', connection && google !== null ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning')}>
          <span className={cn('h-2 w-2 rounded-full', connection && google !== null ? 'bg-success' : 'bg-warning')} aria-hidden="true" />
          {!connection ? 'Google Calendar not connected' : google === null ? 'Google Calendar needs reconnecting' : 'Google Calendar in sync'}
        </a>
        <a href="#clashes" className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1', clashes.length ? 'bg-warning-soft text-warning' : 'bg-surface-muted text-ink-muted')}>
          {clashes.length ? `${clashes.length} clash${clashes.length === 1 ? '' : 'es'} in the next 30 days` : 'No clashes in the next 30 days'}
        </a>
      </div>
      {note && <p className="rounded-md border border-line bg-surface px-3 py-2 text-sm font-medium text-ink">{note}</p>}

      {connection && searchParams.import === '1' && <GoogleImportCard userId={me} email={connection.email} batches={batches} past={searchParams.past === '1'} />}

      <Card>
        <CardContent className="flex flex-col gap-5">
          <form className="flex flex-wrap items-end gap-3 text-sm">
            <input type="hidden" name="view" value={view} />
            <input type="hidden" name="date" value={range.ymd} />
            <label className="flex flex-col gap-1 text-xs font-medium text-ink-muted">
              Teacher
              <Select name="teacher" defaultValue={teacher ?? ''}>
                <option value="">All teachers</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-ink-muted">
              Batch
              <Select name="batch" defaultValue={batch ?? ''}>
                <option value="">All batches</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </label>
            <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
              Show
            </button>
            {(teacher || batch) && (
              <Link href={`/admin/calendar?view=${view}&date=${range.ymd}`} className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                Clear
              </Link>
            )}
          </form>
          <Calendar view={view} ymd={range.ymd} events={events} query={{ teacher, batch }} batches={batches} pull={connection ? pullMyGoogleCalendar : undefined} />
        </CardContent>
      </Card>

      <Fold
        id="clashes"
        open={clashes.length > 0 && clashes.length <= 3}
        title={<>Clashes in the next 30 days {clashes.length > 0 && <span className="font-normal text-warning">({clashes.length})</span>}</>}
        description="The same teacher has two classes within an hour. Move or reassign one from its batch."
      >
        {clashes.length === 0 ? (
          <p className="text-sm text-ink-subtle">None. Every teacher has at most one class at a time.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line text-sm">
            {clashes.map(([a, b]) => (
              <li key={`${a.id}-${b.id}`} className="flex flex-col gap-1 py-2.5">
                <span className="font-medium text-warning">{a.takenBy?.name ?? a.batch.teacher.name}</span>
                {[a, b].map((c) => (
                  <Link key={c.id} href={`/admin/batches/${c.batchId}`} className="text-ink-muted hover:text-ink hover:underline">
                    {formatIstDayLabel(c.scheduledAt)}, {formatIstTime(c.scheduledAt)} · {c.batch.name}
                  </Link>
                ))}
              </li>
            ))}
          </ul>
        )}
      </Fold>

      <Fold
        id="google"
        open={googleOpen}
        title="Google Calendar"
        description={`${connection ? `Connected to ${connection.email}${main ? ', its main calendar' : ', “AlmaED classes” calendar'}.` : 'Not connected.'} Connect, import or disconnect here.`}
      >
        <CardDescription>
          {connection && main
            ? 'Changes go both ways within seconds: a class added, moved or cancelled here is added, moved or deleted there (only that date, never a whole series), and moving or deleting a class there moves or cancels it here (the teacher and students are told of a move, and of a cancel within 30 minutes of the start). New class events you add there become classes by themselves. Its other events show in the calendar above.'
            : connection
              ? 'This is the older way: a separate “AlmaED classes” calendar. To keep the classes in its main calendar, where your schedule is, press Switch account with the same email.'
              : 'Type the Google account to connect, then sign in to it with Google to prove it’s yours. Its main calendar and AlmaEd then stay in step both ways: Import brings in the classes already there, classes added here go there, and cancelling one class deletes only that date.'}
        </CardDescription>
        {personalCalendarConfigured() ? (
          <div className="flex flex-wrap items-center gap-2">
            <form action="/api/google-calendar/connect" method="post" className="flex flex-wrap items-center gap-2">
              <Input name="email" type="email" required placeholder="name@gmail.com" defaultValue={connection?.email} aria-label="Google account email" className="w-72" />
              <button type="submit" className={buttonVariants()}>
                {connection ? 'Switch account' : 'Connect'}
              </button>
            </form>
            {connection && google !== null && searchParams.import !== '1' && (
              <Link href="/admin/calendar?import=1" className={buttonVariants({ variant: 'secondary' })}>
                Import classes from it
              </Link>
            )}
            {connection && (
              <form action="/api/google-calendar/disconnect" method="post">
                <button type="submit" className={buttonVariants({ variant: 'ghost' })}>
                  Disconnect
                </button>
              </form>
            )}
          </div>
        ) : (
          <p className="text-sm text-ink-subtle">{calendarNotes['not-configured']}</p>
        )}
        {connection && google === null && <p className="text-sm text-warning">Can’t read this account’s events. Connect again and allow AlmaEd to see your calendar events.</p>}
      </Fold>
    </div>
  );
}
