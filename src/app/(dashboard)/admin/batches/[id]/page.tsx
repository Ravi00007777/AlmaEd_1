import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { addCalendarUrl } from '@/lib/google-calendar';
import { formatIstDayLabel, formatIstTime, startOfTodayIst } from '@/lib/ist';
import { AddClassForm } from './add-class-form';
import { ExistingGroupForm } from './existing-group-form';
import { MeetLinkAllForm } from './meet-link-all-form';
import { GroupLinksForm } from './group-links-form';
import { RenameBatchForm } from './rename-batch-form';
import { RemoveBatchButton } from './remove-batch-button';
import { SendInvitesForm } from './send-invites-form';
import { BatchEmailsForm } from './batch-emails-form';
import { batchEmails } from '@/lib/batch-emails';
import { WeeklySlotForm } from './weekly-slot-form';
import { SheetSyncForm } from './sheet-sync-form';
import { addCoTeacher, cancelClass, changeSeriesTime, markClassEnded, removeClass, restoreClass, removeCoTeacher, setClassTaker, removeWeeklySlot, setAutoRecord, setWaReminders, updateClassTopic } from '../actions';
import { classEnded } from '@/lib/class-status';
import { topUpWeeklyClasses } from '@/lib/weekly-classes';
import { WEEKDAYS } from '@/lib/weekly-occurrences';
import { createStudentGroup } from '../actions';
import { ConfirmAction } from '@/components/confirm-action';
import { ResourcesTable } from '@/components/resources-table';
import { AttendanceForm } from '@/components/attendance-form';
import { attachResourceDueDates } from '@/lib/resource-due-dates';
import { getDoubtThread, getDoubtCounts } from '@/lib/doubts';
import { DoubtChat } from '@/components/doubt-chat';
import { DoubtStudentPicker } from '@/components/doubt-student-picker';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState } from '@/components/ui/empty-state';
import { Badge, ClassStatusBadge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/components/ui/cn';
import { Fold, PageTabs, pickTab } from '@/components/ui/fold';
import { MAIN } from '@/lib/calendar-plan';
import { repeatPattern } from '@/lib/google-import';
import { UsersIcon, CalendarIcon, ChevronLeftIcon, ChevronDownIcon, PlusIcon, VideoIcon } from '@/components/ui/icons';
import { openLabel, platformOf } from '@/lib/platform';
import { OBS_RECORDING } from '@/lib/recording-switch';

// One part of the batch at a time, so the page stays short: Classes first, the rarely changed setup last.
const TABS = [
  { id: 'classes', label: 'Classes' },
  { id: 'students', label: 'Students' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'resources', label: 'Resources' },
  { id: 'doubts', label: 'Doubts' },
  { id: 'settings', label: 'Settings' },
] as const;
type Tab = (typeof TABS)[number]['id'];

// Upcoming classes listed before "Show all": a year of daily classes is hundreds of rows.
const FIRST_CLASSES = 20;

const input = 'h-9 w-full rounded-md border border-line bg-surface px-2.5 text-sm text-ink placeholder:text-ink-subtle focus:border-primary-500 focus:outline-none';

// Room for sending a batch's calendar invites from this page.
export const maxDuration = 60;

export default async function BatchDetailPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { tab?: string; all?: string; student?: string; clash?: string; note?: string };
}) {
  // The doubt picker links with ?student= only, so that lands on Doubts.
  const tab = pickTab(TABS, searchParams.tab, searchParams.student ? 'doubts' : 'classes');
  const showAll = searchParams.all === '1';

  // Keeps the next few weeks of weekly classes in place whenever admin looks at the batch.
  await topUpWeeklyClasses(params.id);

  // From today (IST) to the end of the course, earliest first: past classes are done with.
  const upcoming = { batchId: params.id, scheduledAt: { gte: startOfTodayIst() }, status: { not: 'REMOVED' as const } };
  const [batch, classCount] = await Promise.all([
    prisma.batch.findUnique({
      where: { id: params.id },
      include: {
        teacher: true,
        coTeachers: { include: { teacher: { select: { id: true, name: true } } } },
        students: { include: { student: true } },
        classes: { where: { scheduledAt: upcoming.scheduledAt, status: upcoming.status }, orderBy: { scheduledAt: 'asc' }, include: { location: true }, take: showAll ? undefined : FIRST_CLASSES },
        weeklySlots: { orderBy: [{ weekday: 'asc' }, { time: 'asc' }] },
        resources: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    }),
    prisma.class.count({ where: upcoming }),
  ]);

  if (!batch || batch.archivedAt) notFound();

  const now = new Date();
  const nextClass = batch.classes.find((c) => c.status === 'SCHEDULED' && !classEnded(c, now));
  // The classes that are dates of a repeating event in the admin's Google Calendar (a date's event id
  // ends in "_" + its start), and how that repeats: Google is where this batch's schedule is changed.
  const DATE = /_\d{8}(T\d{6}Z)?$/;
  const seriesOf = new Map(
    (await prisma.calendarEvent.findMany({ where: { calendarId: MAIN, classId: { in: batch.classes.map((c) => c.id) } }, select: { classId: true, eventId: true } }))
      .filter((r) => DATE.test(r.eventId))
      .map((r) => [r.classId, r.eventId.replace(DATE, '')]),
  );
  const seriesDates = new Map<string, Date[]>();
  for (const c of batch.classes) {
    const s = seriesOf.get(c.id);
    if (s && c.status === 'SCHEDULED') seriesDates.set(s, [...(seriesDates.get(s) ?? []), c.scheduledAt]);
  }
  const googleRepeats = repeatPattern([...seriesDates.values()].flat());
  // The time most of a series' classes are at, for its "move all" box.
  const usualTime = (dates: Date[]) => {
    const n = new Map<string, number>();
    for (const d of dates) n.set(new Date(d.getTime() + 330 * 60e3).toISOString().slice(11, 16), (n.get(new Date(d.getTime() + 330 * 60e3).toISOString().slice(11, 16)) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
  };

  // Each student's WhatsApp group, as the relay reports it.
  const groups = new Map(
    (
      await prisma.waConversation.findMany({
        where: { teacherId: batch.teacherId, studentId: { in: batch.students.map((m) => m.studentId) } },
        select: {
          studentId: true,
          studentGroupJid: true,
          studentGroupInvite: true,
          existingGroup: true,
          wantsNewGroup: true,
          note: true,
          groupName: true,
        },
      })
    ).map((c) => [c.studentId, c]),
  );
  const groupStatus = (studentId: string) => {
    const c = groups.get(studentId);
    if (c?.studentGroupInvite) return { text: 'Joining the existing WhatsApp group (within a minute)…', tone: 'text-warning' };
    if (c?.wantsNewGroup && !c.studentGroupJid && !c.note) {
      return { text: 'Creating the WhatsApp group (within a minute)…', tone: 'text-warning' };
    }
    // The relay renames one group a minute, so a big batch takes a while to catch up.
    if (c?.studentGroupJid && !c.existingGroup && c.groupName !== batch.name) {
      return { text: `Renaming the WhatsApp group to "${batch.name}"…`, tone: 'text-warning' };
    }
    if (c?.note) return { text: c.note, tone: 'text-warning' };
    if (c?.studentGroupJid) {
      return { text: c.existingGroup ? 'Existing WhatsApp group linked ✓' : 'WhatsApp group created ✓', tone: 'text-success' };
    }
    return { text: 'No WhatsApp group yet', tone: 'text-ink-subtle' };
  };

  // Who taught the classes (Attendance tab only): the last 60 days' ended classes to mark, and every marked class to count.
  const teachers = await prisma.user.findMany({ where: { role: 'TEACHER', isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } });
  const [recentClasses, markedClasses] =
    tab === 'attendance'
      ? await Promise.all([
          prisma.class.findMany({
            where: { batchId: batch.id, scheduledAt: { gte: new Date(now.getTime() - 60 * 864e5), lte: now }, status: { in: ['SCHEDULED', 'COMPLETED'] } },
            include: { takenBy: { select: { name: true } }, feedback: { select: { stars: true, comment: true } }, attendance: { select: { studentId: true, present: true } } },
            orderBy: { scheduledAt: 'desc' },
          }),
          prisma.class.findMany({ where: { batchId: batch.id, takenById: { not: null } }, select: { scheduledAt: true, takenBy: { select: { name: true } } } }),
        ])
      : [[], []];
  const endedClasses = recentClasses.filter((cls) => classEnded(cls, now));
  const istMonth = (d: Date) => new Date(d.getTime() + 330 * 60000).toISOString().slice(0, 7);
  const takenCounts = new Map<string, { month: number; all: number }>();
  for (const cls of markedClasses) {
    const c = takenCounts.get(cls.takenBy!.name) ?? { month: 0, all: 0 };
    c.all++;
    if (istMonth(cls.scheduledAt) === istMonth(now)) c.month++;
    takenCounts.set(cls.takenBy!.name, c);
  }

  const selectedStudentId = searchParams.student ?? batch.students[0]?.student.id;
  const [doubtCounts, doubtMessages, resources] = await Promise.all([
    tab === 'doubts' ? getDoubtCounts(batch.id) : {},
    tab === 'doubts' && selectedStudentId ? getDoubtThread(batch.id, selectedStudentId) : [],
    tab === 'resources' ? attachResourceDueDates(batch.resources) : [],
  ]);

  // Upcoming classes under a heading per month (IST).
  const monthLabel = (d: Date) => new Date(d.getTime() + 330 * 60000).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const months: [string, typeof batch.classes][] = [];
  for (const cls of batch.classes) {
    const label = monthLabel(cls.scheduledAt);
    if (months.at(-1)?.[0] !== label) months.push([label, []]);
    months.at(-1)![1].push(cls);
  }

  const counts: Partial<Record<Tab, number>> = { classes: classCount, students: batch.students.length };
  const tabHref = (id: Tab) => `/admin/batches/${batch.id}?tab=${id}`;

  return (
    <div className="flex flex-col gap-5">
      <Link href="/admin/batches" className="-mb-2 inline-flex items-center gap-1 self-start text-sm font-medium text-ink-subtle transition-colors hover:text-ink">
        <ChevronLeftIcon className="h-4 w-4" />
        Batches
      </Link>
      {searchParams.clash && <p className="rounded-md border border-warning-line bg-warning-soft px-3 py-2 text-sm text-ink">{searchParams.clash.slice(0, 300)}</p>}
      {searchParams.note && <p className="rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink">{searchParams.note.slice(0, 300)}</p>}

      {/* The batch at a glance: who, when next, and whether reminders are going out. */}
      <Card>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <RenameBatchForm batchId={batch.id} name={batch.name} />
              <p className="mt-1 text-sm text-ink-subtle">
                with {batch.teacher.name} · {batch.students.length} student{batch.students.length === 1 ? '' : 's'}
                {batch.scheduleNote && ` · ${batch.scheduleNote}`}
              </p>
            </div>
            <a href={batch.meetLink} target="_blank" rel="noreferrer" className={buttonVariants({ className: 'flex-none' })}>
              <VideoIcon className="h-4 w-4" />
              {openLabel(platformOf(batch))}
            </a>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-3 py-1 text-ink-muted">
              <CalendarIcon className="h-4 w-4" aria-hidden="true" />
              {nextClass ? (
                <>
                  Next class: <span className="font-medium text-ink">{formatIstDayLabel(nextClass.scheduledAt)}, {formatIstTime(nextClass.scheduledAt)} IST</span>
                </>
              ) : (
                'No upcoming class'
              )}
            </span>
            {/* Every class reminder, 30 minutes before: email, WhatsApp (teacher, a substitute, each student group) and app push. */}
            <form action={setWaReminders} className={cn('inline-flex items-center gap-2 rounded-full py-1 pl-3 pr-1', batch.waReminders ? 'bg-success-soft' : 'bg-warning-soft')}>
              <input type="hidden" name="batchId" value={batch.id} />
              <input type="hidden" name="on" value={batch.waReminders ? '0' : '1'} />
              <span className={cn('h-2 w-2 rounded-full', batch.waReminders ? 'bg-success' : 'bg-warning')} aria-hidden="true" />
              <span className={batch.waReminders ? 'text-success' : 'text-warning'}>{batch.waReminders ? 'Reminders on' : 'Reminders off'}</span>
              <button type="submit" className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-medium text-ink shadow-sm transition-colors hover:bg-surface-muted">
                {batch.waReminders ? 'Stop' : 'Turn on'}
              </button>
            </form>
            {googleRepeats && (
              <Link href={tabHref('settings')} className="inline-flex items-center gap-1.5 rounded-full bg-info-soft px-3 py-1 text-info">
                Google Calendar: {googleRepeats}
              </Link>
            )}
            <Badge variant={batch.autoRecordAt ? 'info' : 'neutral'} className="px-3 py-1 text-sm font-normal">
              {batch.autoRecordAt ? 'Recording automatically' : OBS_RECORDING ? 'Recording by teacher (OBS)' : 'Not recorded'}
            </Badge>
          </div>
        </CardContent>
      </Card>

      <PageTabs tabs={TABS.map((x) => ({ ...x, count: counts[x.id] }))} current={tab} href={(id) => tabHref(id as Tab)} />

      {tab === 'classes' && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Upcoming classes</CardTitle>
              <CardDescription>Click a class to move it, change its topic or link, or cancel it. Times are IST.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              {batch.classes.length === 0 ? (
                <EmptyState icon={<CalendarIcon className="h-8 w-8" />} title="No classes scheduled yet" />
              ) : (
                months.map(([label, list]) => (
                  <section key={label} aria-label={label}>
                    <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-subtle">{label}</h4>
                    <ul className="flex flex-col divide-y divide-line">
                      {list.map((cls) => (
                        <li key={cls.id}>
                          <details className="group">
                            <summary className="-mx-2 flex cursor-pointer list-none items-center gap-3 rounded-md px-2 py-2.5 text-sm transition-colors hover:bg-surface-muted [&::-webkit-details-marker]:hidden">
                              <span className="w-32 flex-none">
                                <span className="block font-medium text-ink">{formatIstDayLabel(cls.scheduledAt)}</span>
                                <span className="block text-xs tabular-nums text-ink-subtle">{formatIstTime(cls.scheduledAt)}</span>
                              </span>
                              <span className={cn('min-w-0 flex-1 truncate', cls.topic ? 'text-ink-muted' : 'text-ink-subtle')}>{cls.topic || 'No topic'}</span>
                              <span className="hidden text-xs text-ink-subtle sm:inline">{cls.slotId ? 'Weekly' : 'One-off'}</span>
                              <ClassStatusBadge status={cls.status} scheduledAt={cls.scheduledAt} />
                              <ChevronDownIcon className="h-4 w-4 flex-none text-ink-subtle transition-transform group-open:rotate-180" aria-hidden="true" />
                            </summary>
                            <div className="mb-3 mt-1 flex flex-col gap-3 rounded-lg bg-surface-muted p-3">
                              {/* Admin can move any class, and set or fix its topic and Meet link, by hand. */}
                              {/* Keyed by the link shown, so the boxes refill after "Save for all classes" changes it. */}
                              <form key={`${cls.meetLink ?? batch.meetLink}|${cls.location?.address ?? ''}`} action={updateClassTopic} className="grid gap-3 sm:grid-cols-2">
                                <input type="hidden" name="classId" value={cls.id} />
                                <label className="flex flex-col gap-1 text-xs font-medium text-ink-muted">
                                  Date and time (IST)
                                  <input
                                    name="scheduledAt"
                                    type="datetime-local"
                                    // IST wall-clock time, which is what datetime-local shows and admins mean.
                                    defaultValue={new Date(new Date(cls.scheduledAt).getTime() + 330 * 60000).toISOString().slice(0, 16)}
                                    className={input}
                                  />
                                </label>
                                <label className="flex flex-col gap-1 text-xs font-medium text-ink-muted">
                                  Topic
                                  <input name="topic" defaultValue={cls.topic ?? ''} placeholder="e.g. Chapter 3: Motion" maxLength={200} className={input} />
                                </label>
                                <label className="flex flex-col gap-1 text-xs font-medium text-ink-muted">
                                  Meet link
                                  {/* The link this class actually uses: its own, else the batch's. */}
                                  <input name="meetLink" type="url" defaultValue={cls.meetLink ?? batch.meetLink} placeholder="Blank uses the batch link" className={input} />
                                </label>
                                <label className="flex flex-col gap-1 text-xs font-medium text-ink-muted">
                                  In person at
                                  <input name="address" defaultValue={cls.location?.address ?? ''} placeholder="Blank means online" maxLength={200} className={input} />
                                </label>
                                <div className="sm:col-span-2">
                                  <button type="submit" className={buttonVariants({ size: 'sm' })}>
                                    Save changes
                                  </button>
                                </div>
                              </form>
                              <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                                {cls.status === 'SCHEDULED' && new Date(cls.scheduledAt) <= now && !classEnded(cls) && (
                                  <form action={markClassEnded}>
                                    <input type="hidden" name="classId" value={cls.id} />
                                    <input type="hidden" name="batchId" value={batch.id} />
                                    <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
                                      Mark ended
                                    </button>
                                  </form>
                                )}
                                {cls.status === 'SCHEDULED' && !classEnded(cls) && (
                                  <ConfirmAction
                                    action={cancelClass}
                                    fields={{ classId: cls.id, batchId: batch.id }}
                                    label="Cancel this class"
                                    question="Cancel this class? No reminder goes out. The teacher and students get a cancellation only if it starts within 30 minutes."
                                    confirmLabel="Yes, cancel"
                                  />
                                )}
                                {cls.status === 'CANCELLED' && new Date(cls.scheduledAt) > now && (
                                  <ConfirmAction
                                    action={restoreClass}
                                    fields={{ classId: cls.id, batchId: batch.id }}
                                    label="Restore"
                                    question="Restore this class? Its reminders go out as usual."
                                    confirmLabel="Yes, restore"
                                  />
                                )}
                                {cls.status === 'CANCELLED' && (
                                  <form action={removeClass}>
                                    <input type="hidden" name="classId" value={cls.id} />
                                    <input type="hidden" name="batchId" value={batch.id} />
                                    <button type="submit" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                                      Remove from lists
                                    </button>
                                  </form>
                                )}
                              </div>
                            </div>
                          </details>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))
              )}
              {!showAll && classCount > batch.classes.length && (
                <Link href={`${tabHref('classes')}&all=1`} className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'self-start' })}>
                  Show all {classCount} classes
                </Link>
              )}
            </CardContent>
          </Card>

          <Fold title={<span className="inline-flex items-center gap-2"><PlusIcon className="h-4 w-4 text-primary-600" aria-hidden="true" />Add an extra (one-off) class</span>}>
            {/* keyed on the link so both forms show the new one after either changes it */}
            <AddClassForm key={batch.meetLink} batchId={batch.id} meetLink={batch.meetLink} />
          </Fold>
        </>
      )}

      {tab === 'students' && (
        <Card>
          <CardHeader>
            <CardTitle>Students</CardTitle>
            <CardDescription>Each student&rsquo;s WhatsApp group gets the class reminders. Make a new group, or link one the family already has.</CardDescription>
          </CardHeader>
          <CardContent>
            {batch.students.length === 0 ? (
              <EmptyState icon={<UsersIcon className="h-8 w-8" />} title="No students yet" />
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {batch.students.map((membership) => (
                  <li key={membership.id} className="flex items-start gap-3 py-3 text-sm first:pt-0 last:pb-0">
                    <Avatar name={membership.student.name} image={membership.student.image} />
                    <div className="flex flex-col gap-1">
                      <p className="font-medium text-ink">{membership.student.name}</p>
                      <p className="text-ink-subtle">{membership.student.email}</p>
                      <p className={`text-xs ${groupStatus(membership.studentId).tone}`}>{groupStatus(membership.studentId).text}</p>
                      <div className="flex flex-wrap items-center gap-3">
                        {/* Groups are made only on request, never just because the batch exists. */}
                        {!groups.get(membership.studentId)?.studentGroupJid &&
                          !groups.get(membership.studentId)?.wantsNewGroup &&
                          !groups.get(membership.studentId)?.studentGroupInvite && (
                            <form action={createStudentGroup}>
                              <input type="hidden" name="batchId" value={batch.id} />
                              <input type="hidden" name="studentId" value={membership.studentId} />
                              <button type="submit" className="text-xs font-medium text-primary-600 hover:underline">
                                Create new WhatsApp group
                              </button>
                            </form>
                          )}
                        <ExistingGroupForm batchId={batch.id} studentId={membership.studentId} />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'attendance' && (
        <Card>
          <CardHeader>
            <CardTitle>Classes taken</CardTitle>
            <CardDescription>
              Mark who taught each ended class (the batch&rsquo;s teacher or a substitute) and who attended (the teacher can mark it too, from their Classes page). The counts are the classes marked; this month is IST.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {takenCounts.size > 0 && (
              <table className="w-full max-w-md text-sm">
                <thead>
                  <tr className="text-left text-xs text-ink-subtle">
                    <th className="py-1 font-medium">Teacher</th>
                    <th className="py-1 text-right font-medium">This month</th>
                    <th className="py-1 text-right font-medium">All time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {[...takenCounts].sort((a, b) => b[1].all - a[1].all).map(([name, c]) => (
                    <tr key={name}>
                      <td className="py-1.5 text-ink">{name}</td>
                      <td className="py-1.5 text-right tabular-nums">{c.month}</td>
                      <td className="py-1.5 text-right tabular-nums">{c.all}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {endedClasses.length === 0 ? (
              <p className="text-sm text-ink-subtle">No ended classes in the last 60 days.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {endedClasses.map((cls) => (
                  <li key={cls.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                    <div className="flex flex-col">
                      <span className="font-medium text-ink">
                        {formatIstDayLabel(cls.scheduledAt)}, {formatIstTime(cls.scheduledAt)} IST
                        {cls.topic && <span className="font-normal text-ink-subtle"> · {cls.topic}</span>}
                      </span>
                      <span className={`text-xs ${cls.takenBy ? 'text-success' : 'text-warning'}`}>{cls.takenBy ? `Done by ${cls.takenBy.name} ✓` : 'Not marked'}</span>
                      {/* Students' ratings of this class, from their dashboard. */}
                      {cls.feedback.length > 0 && (
                        <span className="text-xs text-ink-subtle">
                          {(cls.feedback.reduce((sum, f) => sum + f.stars, 0) / cls.feedback.length).toFixed(1)} ★ from {cls.feedback.length}
                          {cls.feedback.filter((f) => f.comment).map((f, i) => (
                            <span key={i} className="block italic">&ldquo;{f.comment}&rdquo;</span>
                          ))}
                        </span>
                      )}
                    </div>
                    {/* Keyed by the marked teacher, so the box shows it after saving. */}
                    <form key={cls.takenById ?? ''} action={setClassTaker} className="flex items-center gap-2">
                      <input type="hidden" name="classId" value={cls.id} />
                      <input type="hidden" name="batchId" value={batch.id} />
                      <select
                        name="teacherId"
                        defaultValue={cls.takenById ?? batch.teacherId}
                        aria-label="Taught by"
                        className="h-8 rounded border border-line px-2 text-xs text-ink focus:border-primary-500 focus:outline-none"
                      >
                        {teachers.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                        <option value="">Not taken / clear</option>
                      </select>
                      <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
                        {cls.takenBy ? 'Change' : 'Mark done'}
                      </button>
                    </form>
                    <div className="w-full">
                      <AttendanceForm classId={cls.id} students={batch.students.map((m) => m.student)} marks={cls.attendance} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'resources' && (
        <Card>
          <CardHeader>
            <CardTitle>Resources shared</CardTitle>
          </CardHeader>
          <CardContent>
            <ResourcesTable resources={resources} />
          </CardContent>
        </Card>
      )}

      {tab === 'doubts' && (
        <Card>
          <CardHeader>
            <CardTitle>Doubts</CardTitle>
            <CardDescription>Read-only. Pick a student to see their thread with the teacher.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {batch.students.length === 0 ? (
              <EmptyState icon={<UsersIcon className="h-8 w-8" />} title="No students yet" />
            ) : (
              <>
                <DoubtStudentPicker
                  basePath={`/admin/batches/${batch.id}`}
                  students={batch.students.map((m) => ({ id: m.student.id, name: m.student.name }))}
                  selectedStudentId={selectedStudentId!}
                  counts={doubtCounts}
                />
                <DoubtChat viewer="admin" batchId={batch.id} studentId={selectedStudentId!} currentUserId="" messages={doubtMessages} readOnly={true} />
              </>
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'settings' && (
        <div className="flex flex-col gap-5">
          <Card>
            <CardHeader>
              <CardTitle>Reminders and recording</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-5 sm:grid-cols-2">
              <form action={setWaReminders} className="flex flex-col items-start gap-2">
                <input type="hidden" name="batchId" value={batch.id} />
                <input type="hidden" name="on" value={batch.waReminders ? '0' : '1'} />
                <p className="text-sm font-medium text-ink">Class reminders</p>
                <p className="text-xs text-ink-muted">
                  {batch.waReminders
                    ? 'On: email and WhatsApp reminder 30 minutes before each class, to the teacher, the families and the student groups.'
                    : 'Off: no reminders for this batch, by email, WhatsApp or app.'}
                </p>
                <button type="submit" className={buttonVariants({ variant: batch.waReminders ? 'secondary' : 'primary', size: 'sm' })}>
                  {batch.waReminders ? 'Stop reminders' : 'Send reminders'}
                </button>
              </form>
              {/* The AlmaEd recorder joins every class of this batch and streams it to YouTube. */}
              <form action={setAutoRecord} className="flex flex-col items-start gap-2">
                <input type="hidden" name="batchId" value={batch.id} />
                <input type="hidden" name="on" value={batch.autoRecordAt ? '0' : '1'} />
                <p className="text-sm font-medium text-ink">Recording</p>
                <p className="text-xs text-ink-muted">
                  {batch.autoRecordAt
                    ? 'On: the AlmaEd recorder joins each class as host and streams it to YouTube. Make the Meet links from almaed.recorder@gmail.com.'
                    : OBS_RECORDING ? 'Off: teachers record from their Classes page with OBS.' : 'Off: classes are not recorded.'}
                </p>
                {!batch.autoRecordAt && (
                  <label className="flex items-start gap-2 text-xs text-ink-muted">
                    <input type="checkbox" name="told" value="yes" required className="mt-0.5" />
                    The families were told these classes are recorded.
                  </label>
                )}
                <button type="submit" className={buttonVariants({ variant: batch.autoRecordAt ? 'secondary' : 'primary', size: 'sm' })}>
                  {batch.autoRecordAt ? 'Stop recording automatically' : 'Record automatically'}
                </button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Emails and calendar invites</CardTitle>
              <CardDescription>
                Classes are added to these addresses&rsquo; Google Calendars automatically, and they get a reminder email 30 minutes before each class (unless reminders are stopped).
                Each address is emailed on its own, so nobody sees the others.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <BatchEmailsForm batchId={batch.id} {...batchEmails(batch)} />
              <div className="flex flex-wrap items-start gap-2 border-t border-line pt-4">
                <SendInvitesForm batchId={batch.id} />
                {batch.googleCalendarId && (
                  // The batch's own Google Calendar, shared with its teacher and families: added once, then it updates itself.
                  <a href={addCalendarUrl(batch.googleCalendarId)} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'secondary' })}>
                    <CalendarIcon className="h-4 w-4" />
                    Add to Google Calendar
                  </a>
                )}
                {/* The next 30 days as a .ics file to import into Google/Apple Calendar or Outlook. */}
                <a href={`/api/batches/${batch.id}/calendar`} download className={buttonVariants({ variant: 'ghost' })}>
                  <CalendarIcon className="h-4 w-4" />
                  Download calendar (30 days)
                </a>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Weekly schedule</CardTitle>
              {googleRepeats && (
                <p className="rounded-md border border-info-line bg-info-soft px-3 py-2 text-sm text-ink">
                  This batch&rsquo;s classes come from your Google Calendar: {googleRepeats} (IST). Change the time here or in Google (all events) and the other follows; change the days in
                  Google. Times added under &ldquo;Every … at&rdquo; below make extra classes.
                </p>
              )}
              {[...seriesDates].map(([seriesId, dates]) => (
                // Every upcoming date of this repeating event to a new time of day (changeSeriesTime).
                <form key={seriesId} action={changeSeriesTime} className="flex flex-wrap items-end gap-2 text-sm">
                  <input type="hidden" name="batchId" value={batch.id} />
                  <input type="hidden" name="seriesId" value={seriesId} />
                  <label className="flex flex-col gap-1 text-xs font-medium text-ink-muted">
                    Move all upcoming classes ({repeatPattern(dates)}) to
                    <input name="time" type="time" required defaultValue={usualTime(dates)} className="h-9 rounded-md border border-line bg-surface px-2.5 text-sm text-ink focus:border-primary-500 focus:outline-none" />
                  </label>
                  <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
                    Move all
                  </button>
                </form>
              ))}
              <CardDescription>
                Classes repeat every week at these times, created 4 weeks ahead and rolling forward. Cancel a single week&rsquo;s class on the Classes tab; removing a weekly class removes its
                upcoming classes.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {batch.weeklySlots.length > 0 && (
                <ul className="flex flex-col gap-2 text-sm">
                  {batch.weeklySlots.map((slot) => (
                    <li key={slot.id} className="flex flex-wrap items-center gap-3">
                      <span className="font-medium text-ink">
                        Every {WEEKDAYS[slot.weekday]} at {slot.time} IST
                      </span>
                      <ConfirmAction action={removeWeeklySlot} fields={{ slotId: slot.id }} label="Remove" question="Remove this weekly class and its upcoming classes?" confirmLabel="Yes, remove" />
                    </li>
                  ))}
                </ul>
              )}
              <WeeklySlotForm batchId={batch.id} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Links and WhatsApp group description</CardTitle>
              <CardDescription>
                These links show on the teacher and student pages and make up the student WhatsApp group&rsquo;s description. Save, and the relay updates the group descriptions within a minute.
                Teacher and students are emailed if the Meet link changes.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <GroupLinksForm
                key={`${batch.meetLink}|${batch.scheduleSheetLink ?? ''}|${batch.driveLink ?? ''}`}
                batchId={batch.id}
                initial={{ meetLink: batch.meetLink, scheduleSheetLink: batch.scheduleSheetLink ?? '', driveLink: batch.driveLink ?? '' }}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Meet link for all classes</CardTitle>
              <CardDescription>
                Paste the new link and save: it becomes the batch link and replaces the old link in every class, including classes that had their own link. If the class plan sheet has a Meet link
                column, change it there too, or the next sheet sync puts the old link back.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <MeetLinkAllForm batchId={batch.id} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Class plan (Google Sheet)</CardTitle>
              <CardDescription>
                A sheet with columns <strong>Date</strong> (DD/MM/YYYY), <strong>Time</strong> (17:30 or 5:30 PM, IST), <strong>Topic</strong> and <strong>Meet link</strong> (optional; blank uses
                the batch link), shared as &ldquo;Anyone with the link&rdquo; (Viewer). Sync adds its future classes and sets topics and links; a row at the same time as an existing class just gives it
                that topic. Sync again after editing the sheet.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <SheetSyncForm batchId={batch.id} sheetLink={batch.scheduleSheetLink} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Co-teachers</CardTitle>
              <CardDescription>Co-teachers see the batch, take attendance, write class notes and post in its discussion.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2 text-sm">
              {batch.coTeachers.length === 0 && <span className="text-ink-subtle">None yet.</span>}
              {batch.coTeachers.map((c) => (
                <form key={c.teacherId} action={removeCoTeacher} className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-0.5">
                  <input type="hidden" name="batchId" value={batch.id} />
                  <input type="hidden" name="teacherId" value={c.teacherId} />
                  <span className="text-ink">{c.teacher.name}</span>
                  <button type="submit" aria-label={`Remove ${c.teacher.name}`} className="text-ink-subtle hover:text-danger">
                    ×
                  </button>
                </form>
              ))}
              <form action={addCoTeacher} className="inline-flex items-center gap-1">
                <input type="hidden" name="batchId" value={batch.id} />
                <select name="teacherId" required aria-label="Teacher to add" className="h-8 rounded-md border border-line-strong bg-surface px-2 text-xs text-ink">
                  {teachers
                    .filter((t) => t.id !== batch.teacherId && !batch.coTeachers.some((c) => c.teacherId === t.id))
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </select>
                <button type="submit" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                  Add
                </button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-danger-line">
            <CardHeader>
              <CardTitle>Remove this batch</CardTitle>
              <CardDescription>It disappears for the teacher and students, and the relay leaves its WhatsApp groups. Only do this when the course has finished.</CardDescription>
            </CardHeader>
            <CardContent>
              <RemoveBatchButton batchId={batch.id} />
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
