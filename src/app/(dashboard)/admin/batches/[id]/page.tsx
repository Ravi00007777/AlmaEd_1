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
import { addCoTeacher, cancelClass, markClassEnded, removeClass, restoreClass, removeCoTeacher, setClassTaker, removeWeeklySlot, setAutoRecord, setWaReminders, updateClassTopic } from '../actions';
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
import { ClassStatusBadge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { UsersIcon, CalendarIcon, ChevronLeftIcon, VideoIcon } from '@/components/ui/icons';

const sections = [
  ['students', 'Students'],
  ['links', 'Links'],
  ['schedule', 'Weekly schedule'],
  ['classes', 'Classes'],
  ['taken', 'Classes taken'],
  ['resources', 'Resources'],
  ['doubts', 'Doubts'],
] as const;

// Room for sending a batch's calendar invites from this page.
export const maxDuration = 60;

export default async function BatchDetailPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { student?: string; clash?: string };
}) {
  // Keeps the next few weeks of weekly classes in place whenever admin looks at the batch.
  await topUpWeeklyClasses(params.id);

  const batch = await prisma.batch.findUnique({
    where: { id: params.id },
    include: {
      teacher: true,
      coTeachers: { include: { teacher: { select: { id: true, name: true } } } },
      students: { include: { student: true } },
      // From today (IST) to the end of the course, earliest first: past classes are done with.
      classes: { where: { scheduledAt: { gte: startOfTodayIst() }, status: { not: 'REMOVED' } }, orderBy: { scheduledAt: 'asc' }, include: { location: true } },
      weeklySlots: { orderBy: [{ weekday: 'asc' }, { time: 'asc' }] },
      resources: { orderBy: { createdAt: 'desc' }, take: 20 },
    },
  });

  if (!batch || batch.archivedAt) notFound();

  const resources = await attachResourceDueDates(batch.resources);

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

  // Who taught the classes: the last 60 days' ended classes to mark, and every marked class to count.
  const now = new Date();
  const [recentClasses, markedClasses, teachers] = await Promise.all([
    prisma.class.findMany({
      where: { batchId: batch.id, scheduledAt: { gte: new Date(now.getTime() - 60 * 864e5), lte: now }, status: { in: ['SCHEDULED', 'COMPLETED'] } },
      include: { takenBy: { select: { name: true } }, feedback: { select: { stars: true, comment: true } }, attendance: { select: { studentId: true, present: true } } },
      orderBy: { scheduledAt: 'desc' },
    }),
    prisma.class.findMany({ where: { batchId: batch.id, takenById: { not: null } }, select: { scheduledAt: true, takenBy: { select: { name: true } } } }),
    prisma.user.findMany({ where: { role: 'TEACHER', isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
  ]);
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
  const doubtCounts = await getDoubtCounts(batch.id);
  const doubtMessages = selectedStudentId ? await getDoubtThread(batch.id, selectedStudentId) : [];

  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/batches" className="-mb-3 inline-flex items-center gap-1 self-start text-sm font-medium text-ink-subtle transition-colors hover:text-ink">
        <ChevronLeftIcon className="h-4 w-4" />
        Batches
      </Link>
      {searchParams.clash && <p className="rounded-md border border-warning-line bg-warning-soft px-3 py-2 text-sm text-ink">{searchParams.clash.slice(0, 300)}</p>}
      <Card>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <RenameBatchForm batchId={batch.id} name={batch.name} />
              <p className="mt-1 text-sm text-ink-subtle">
                with {batch.teacher.name}
                {batch.scheduleNote && ` · ${batch.scheduleNote}`}
              </p>
              {/* Co-teachers see the batch, take attendance, write class notes and post in its discussion. */}
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                <span className="text-ink-subtle">Co-teachers:</span>
                {batch.coTeachers.length === 0 && <span className="text-ink-subtle">none</span>}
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
                  <select name="teacherId" required className="h-7 rounded-md border border-line-strong bg-surface px-2 text-xs text-ink">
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
              </div>
            </div>
            <a href={batch.meetLink} target="_blank" rel="noreferrer" className={buttonVariants({ className: 'flex-none' })}>
              <VideoIcon className="h-4 w-4" />
              Open Meet
            </a>
          </div>
          <div className="flex flex-wrap gap-2">
            {batch.googleCalendarId && (
              // The batch's own Google Calendar, shared with its teacher and families: added once, then it updates itself.
              <a href={addCalendarUrl(batch.googleCalendarId)} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
                <CalendarIcon className="h-4 w-4" />
                Add to Google Calendar
              </a>
            )}
            {/* The next 30 days as a .ics file to import into Google/Apple Calendar or Outlook. */}
            <a href={`/api/batches/${batch.id}/calendar`} download className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
              <CalendarIcon className="h-4 w-4" />
              Download calendar (30 days)
            </a>
          </div>
        </CardContent>
        <CardContent className="flex flex-col gap-3 border-t border-line pt-4">
          <div>
            <p className="text-sm font-semibold text-ink">Google Calendar and reminder emails</p>
            <p className="text-xs text-ink-subtle">
              Classes are added to these addresses&rsquo; Google Calendars automatically, and they get a reminder email 30 minutes before each class (unless reminders are stopped below).
              Each address is emailed on its own, so nobody sees the others.
            </p>
          </div>
          <BatchEmailsForm batchId={batch.id} {...batchEmails(batch)} />
        </CardContent>
        <CardContent className="flex flex-wrap items-start justify-between gap-3 border-t border-line pt-4">
          <div className="flex flex-wrap items-start gap-3">
            <SendInvitesForm batchId={batch.id} />
            {/* Every class reminder, 30 minutes before: email, WhatsApp (teacher, a substitute, each student group) and app push. */}
            <form action={setWaReminders} className="flex flex-col items-start gap-1">
              <input type="hidden" name="batchId" value={batch.id} />
              <input type="hidden" name="on" value={batch.waReminders ? '0' : '1'} />
              <button type="submit" className={buttonVariants({ variant: batch.waReminders ? 'secondary' : 'primary' })}>
                {batch.waReminders ? 'Stop reminders' : 'Send reminders'}
              </button>
              <p className="text-xs text-ink-muted">
                {batch.waReminders
                  ? 'On: email and WhatsApp reminder 30 minutes before each class, to the teacher, the families and the student groups.'
                  : 'Off: no reminders for this batch, by email, WhatsApp or app.'}
              </p>
            </form>
            {/* The AlmaEd recorder joins every class of this batch and streams it to YouTube. */}
            <form action={setAutoRecord} className="flex max-w-xs flex-col items-start gap-1">
              <input type="hidden" name="batchId" value={batch.id} />
              <input type="hidden" name="on" value={batch.autoRecordAt ? '0' : '1'} />
              {!batch.autoRecordAt && (
                <label className="flex items-start gap-2 text-xs text-ink-muted">
                  <input type="checkbox" name="told" value="yes" required className="mt-0.5" />
                  The families were told these classes are recorded.
                </label>
              )}
              <button type="submit" className={buttonVariants({ variant: batch.autoRecordAt ? 'secondary' : 'primary' })}>
                {batch.autoRecordAt ? 'Stop recording automatically' : 'Record automatically'}
              </button>
              <p className="text-xs text-ink-muted">
                {batch.autoRecordAt
                  ? 'On: the AlmaEd recorder joins each class as host and streams it to YouTube. Make the Meet links from almaed.recorder@gmail.com.'
                  : 'Off: teachers record from their Classes page with OBS.'}
              </p>
            </form>
          </div>
          <RemoveBatchButton batchId={batch.id} />
        </CardContent>
      </Card>

      {/* The page is long: jump straight to a section. */}
      <nav aria-label="Sections" className="-my-2 flex flex-wrap gap-x-5 gap-y-1 border-b border-line">
        {sections.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="-mb-px border-b-2 border-transparent py-2 text-sm text-ink-muted transition-colors hover:border-line-strong hover:text-ink">
            {label}
          </a>
        ))}
      </nav>

      <Card id="students" className="scroll-mt-20">
        <CardHeader>
          <CardTitle>
            Students <span className="font-normal text-ink-subtle">({batch.students.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {batch.students.length === 0 ? (
            <EmptyState icon={<UsersIcon className="h-8 w-8" />} title="No students yet" />
          ) : (
            <ul className="flex flex-col gap-3">
              {batch.students.map((membership) => (
                <li key={membership.id} className="flex items-start gap-3 text-sm">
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

      <Card id="links" className="scroll-mt-20">
        <CardHeader>
          <CardTitle>Batch links &amp; WhatsApp group description</CardTitle>
          <CardDescription>
            These links show on the teacher and student pages and make up the student WhatsApp group&rsquo;s description.
            Save, and the relay updates the group descriptions within a minute. Teacher and students are emailed if the
            Meet link changes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <GroupLinksForm
            key={`${batch.meetLink}|${batch.scheduleSheetLink ?? ''}|${batch.driveLink ?? ''}`}
            batchId={batch.id}
            initial={{
              meetLink: batch.meetLink,
              scheduleSheetLink: batch.scheduleSheetLink ?? '',
              driveLink: batch.driveLink ?? '',
            }}
          />
        </CardContent>
      </Card>

      <Card id="schedule" className="scroll-mt-20">
        <CardHeader>
          <CardTitle>Weekly schedule</CardTitle>
          <CardDescription>
            Classes repeat every week at these times, created 4 weeks ahead and rolling forward. Cancel a single
            week&rsquo;s class below; removing a weekly class removes its upcoming classes.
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
                  <ConfirmAction
                    action={removeWeeklySlot}
                    fields={{ slotId: slot.id }}
                    label="Remove"
                    question="Remove this weekly class and its upcoming classes?"
                    confirmLabel="Yes, remove"
                  />
                </li>
              ))}
            </ul>
          )}
          <WeeklySlotForm batchId={batch.id} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Class plan (Google Sheet)</CardTitle>
          <CardDescription>
            A sheet with columns <strong>Date</strong> (DD/MM/YYYY), <strong>Time</strong> (17:30 or 5:30 PM, IST),{' '}
            <strong>Topic</strong> and <strong>Meet link</strong> (optional; blank uses the batch link), shared as &ldquo;Anyone with the link&rdquo; (Viewer). Sync adds its future classes and
            sets topics and links; a row at the same time as an existing class just gives it that topic. Sync again after editing
            the sheet.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SheetSyncForm batchId={batch.id} sheetLink={batch.scheduleSheetLink} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Emergency / one-off class</CardTitle>
          <CardDescription>For an extra class outside the weekly schedule.</CardDescription>
        </CardHeader>
        <CardContent>
          {/* keyed on the link so both forms show the new one after either changes it */}
          <AddClassForm key={batch.meetLink} batchId={batch.id} meetLink={batch.meetLink} />
        </CardContent>
      </Card>

      <Card id="meet-link-all" className="scroll-mt-20">
        <CardHeader>
          <CardTitle>Meet link for all classes</CardTitle>
          <CardDescription>
            Paste the new link and save: it becomes the batch link and replaces the old link in every class, including
            classes that had their own link. If the class plan sheet has a Meet link column, change it there too, or the
            next sheet sync puts the old link back.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <MeetLinkAllForm batchId={batch.id} />
        </CardContent>
      </Card>

      <Card id="classes" className="scroll-mt-20">
        <CardHeader>
          <CardTitle>Classes</CardTitle>
        </CardHeader>
        <CardContent>
          {batch.classes.length === 0 ? (
            <EmptyState icon={<CalendarIcon className="h-8 w-8" />} title="No classes scheduled yet" />
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {batch.classes.map((cls) => (
                // Two lines, so the edit form always has the full width and its Save never gets pushed out.
                <li key={cls.id} className="flex flex-col gap-2 py-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-medium text-ink">
                        {formatIstDayLabel(cls.scheduledAt)}, {formatIstTime(cls.scheduledAt)} IST
                      </span>
                      <span className="text-xs text-ink-subtle">{cls.slotId ? 'Weekly' : 'One-off'}</span>
                      <ClassStatusBadge status={cls.status} scheduledAt={cls.scheduledAt} />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {cls.status === 'SCHEDULED' && new Date(cls.scheduledAt) <= new Date() && !classEnded(cls) && (
                        <form action={markClassEnded}>
                          <input type="hidden" name="classId" value={cls.id} />
                          <input type="hidden" name="batchId" value={batch.id} />
                          <button type="submit" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>Mark ended</button>
                        </form>
                      )}
                      {cls.status === 'SCHEDULED' && !classEnded(cls) && (
                        <ConfirmAction
                          action={cancelClass}
                          fields={{ classId: cls.id, batchId: batch.id }}
                          label="Cancel"
                          question="Cancel this class? It gets no reminder."
                          confirmLabel="Yes, cancel"
                        />
                      )}
                      {cls.status === 'CANCELLED' && new Date(cls.scheduledAt) > new Date() && (
                        <ConfirmAction
                          action={restoreClass}
                          fields={{ classId: cls.id, batchId: batch.id }}
                          label="Restore"
                          question="Restore this class? The teacher and families get its invite again, then the usual reminders."
                          confirmLabel="Yes, restore"
                        />
                      )}
                      {cls.status === 'CANCELLED' && (
                        <form action={removeClass}>
                          <input type="hidden" name="classId" value={cls.id} />
                          <input type="hidden" name="batchId" value={batch.id} />
                          <button type="submit" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>Remove</button>
                        </form>
                      )}
                    </div>
                  </div>
                  {/* Admin can move any class, and set or fix its topic and Meet link, by hand. */}
                  {/* Keyed by the link shown, so the boxes refill after "Save for all classes" changes it. */}
                  <form
                    key={`${cls.meetLink ?? batch.meetLink}|${cls.location?.address ?? ''}`}
                    action={updateClassTopic}
                    className="grid gap-2 sm:grid-cols-[11rem_1fr_1fr_1fr_auto] sm:items-center"
                  >
                    <input type="hidden" name="classId" value={cls.id} />
                    <input
                      name="scheduledAt"
                      type="datetime-local"
                      // IST wall-clock time, which is what datetime-local shows and admins mean.
                      defaultValue={new Date(new Date(cls.scheduledAt).getTime() + 330 * 60000).toISOString().slice(0, 16)}
                      aria-label="Class date and time (IST)"
                      className="h-8 rounded border border-line px-2 text-xs text-ink focus:border-primary-500 focus:outline-none"
                    />
                    <input
                      name="topic"
                      defaultValue={cls.topic ?? ''}
                      placeholder="Topic"
                      aria-label="Class topic"
                      maxLength={200}
                      className="h-8 rounded border border-line px-2 text-xs text-ink focus:border-primary-500 focus:outline-none placeholder:text-ink-subtle"
                    />
                    <input
                      name="meetLink"
                      type="url"
                      // The link this class actually uses: its own, else the batch's.
                      defaultValue={cls.meetLink ?? batch.meetLink}
                      placeholder="Meet link (blank = batch link)"
                      aria-label="Class Meet link"
                      className="h-8 rounded border border-line px-2 text-xs text-ink focus:border-primary-500 focus:outline-none placeholder:text-ink-subtle"
                    />
                    <input
                      name="address"
                      defaultValue={cls.location?.address ?? ''}
                      placeholder="In person at (blank = online)"
                      aria-label="In-person address"
                      maxLength={200}
                      className="h-8 rounded border border-line px-2 text-xs text-ink focus:border-primary-500 focus:outline-none placeholder:text-ink-subtle"
                    />
                    <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
                      Save
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card id="taken" className="scroll-mt-20">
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
                    <span className={`text-xs ${cls.takenBy ? 'text-success' : 'text-warning'}`}>
                      {cls.takenBy ? `Done by ${cls.takenBy.name} ✓` : 'Not marked'}
                    </span>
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

      <Card id="resources" className="scroll-mt-20">
        <CardHeader>
          <CardTitle>Resources shared</CardTitle>
        </CardHeader>
        <CardContent>
          <ResourcesTable resources={resources} />
        </CardContent>
      </Card>

      <Card id="doubts" className="scroll-mt-20">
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
              <DoubtChat
                viewer="admin"
                batchId={batch.id}
                studentId={selectedStudentId!}
                currentUserId=""
                messages={doubtMessages}
                readOnly={true}
              />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
