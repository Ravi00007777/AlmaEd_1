import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BatchDiscussion } from '@/components/batch-discussion';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { addCalendarUrl } from '@/lib/google-calendar';
import { ResourcesTable } from '@/components/resources-table';
import { TeacherHomeworkCard } from '@/components/homework-card';
import { attachResourceDueDates } from '@/lib/resource-due-dates';
import { getDoubtThread, getDoubtCounts } from '@/lib/doubts';
import { DoubtChat } from '@/components/doubt-chat';
import { DoubtStudentPicker } from '@/components/doubt-student-picker';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { PageTabs, pickTab } from '@/components/ui/fold';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState } from '@/components/ui/empty-state';
import { ClassRow } from '@/components/class-row';
import { buttonVariants } from '@/components/ui/button';
import { BookOpenIcon, UsersIcon, CalendarIcon, ChevronLeftIcon, VideoIcon, ExternalLinkIcon } from '@/components/ui/icons';
import { startOfTodayIst } from '@/lib/ist';
import { openLabel, platformOf } from '@/lib/platform';

// One part of the batch at a time.
const TABS = [
  { id: 'classes', label: 'Classes and students' },
  { id: 'assignments', label: 'Assignments' },
  { id: 'doubts', label: 'Doubts' },
  { id: 'discussion', label: 'Discussion' },
] as const;

export default async function TeacherBatchPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { student?: string; tab?: string };
}) {
  const session = await auth();

  const batch = await prisma.batch.findUnique({
    where: { id: params.id },
    include: {
      students: { include: { student: true } },
      classes: { where: { scheduledAt: { gte: startOfTodayIst() }, status: { not: 'REMOVED' } }, orderBy: { scheduledAt: 'asc' }, include: { location: true } },
      resources: { orderBy: { createdAt: 'desc' }, take: 20 },
      coTeachers: { select: { teacherId: true } },
    },
  });

  // Its own teacher, or a co-teacher (no doubts: those are private between the student and their teacher).
  const co = batch?.coTeachers.some((c) => c.teacherId === session?.user.id) ?? false;
  if (!batch || batch.archivedAt || (batch.teacherId !== session?.user.id && !co)) notFound();

  const resources = await attachResourceDueDates(batch.resources);

  const selectedStudentId = searchParams.student ?? batch.students[0]?.student.id;
  const doubtCounts = co ? {} : await getDoubtCounts(batch.id);
  const doubtMessages = !co && selectedStudentId ? await getDoubtThread(batch.id, selectedStudentId) : [];

  // The doubt picker's ?student= links land on Doubts.
  const tab = pickTab(TABS, searchParams.tab, searchParams.student ? 'doubts' : 'classes');
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/teacher" className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-ink-subtle transition-colors hover:text-ink">
          <ChevronLeftIcon className="h-4 w-4" />
          My batches
        </Link>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-ink">{batch.name}</h1>
            {batch.scheduleNote && <p className="mt-1 text-sm text-ink-subtle">{batch.scheduleNote}</p>}
          </div>
          <a href={batch.meetLink} target="_blank" rel="noreferrer" className={buttonVariants({ className: 'flex-none' })}>
            <VideoIcon className="h-4 w-4" />
            {openLabel(platformOf(batch))}
          </a>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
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
      </div>

      <PageTabs tabs={TABS.filter((x) => x.id !== 'doubts' || !co)} current={tab} href={(id) => `/teacher/batches/${batch.id}?tab=${id}`} />
      {tab === 'classes' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Classes</CardTitle>
            </CardHeader>
            <CardContent className="pt-2 sm:pt-3">
              {batch.classes.length === 0 ? (
                <EmptyState icon={<CalendarIcon className="h-8 w-8" />} title="No classes yet" description="Classes appear here once admin schedules them." />
              ) : (
                <ul className="flex flex-col divide-y divide-line">
                  {batch.classes.map((cls) => (
                    <ClassRow key={cls.id} cls={cls} batchMeetLink={batch.meetLink} place={cls.location?.address} showStatus />
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card className="self-start">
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
                  {batch.students.map((m) => (
                    <li key={m.id} className="flex items-center gap-3 text-sm">
                      <Avatar name={m.student.name} image={m.student.image} />
                      <span className="font-medium text-ink">{m.student.name}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}
      {tab === 'assignments' && (
        <>
          {/* Uploading resources is hidden for now: assignments go through the batch's Drive folder
              (set by admin). Put <UploadResourceForm batchId={batch.id} /> back here to restore it. */}
          <Card>
            <CardHeader className="sm:flex-row sm:items-start sm:justify-between sm:gap-4">
              <div className="flex flex-col gap-1">
                <CardTitle>Assignments</CardTitle>
                <CardDescription>
                  {batch.driveLink
                    ? 'Share assignments and notes, and collect submissions, in this batch’s docs.'
                    : 'The admin hasn’t added this batch’s assignment and notes docs yet.'}
                </CardDescription>
              </div>
              {batch.driveLink && (
                <a href={batch.driveLink} target="_blank" rel="noreferrer" className={buttonVariants({ size: 'sm', className: 'mt-2 flex-none self-start sm:mt-0' })}>
                  <BookOpenIcon className="h-4 w-4" />
                  Open docs
                  <ExternalLinkIcon className="h-3.5 w-3.5" />
                </a>
              )}
            </CardHeader>
            <CardContent>
              <ResourcesTable resources={resources} />
            </CardContent>
          </Card>
          <TeacherHomeworkCard batchId={batch.id} />
        </>
      )}
      {tab === 'doubts' && !co && (
        <Card>
          <CardHeader>
            <CardTitle>Doubts</CardTitle>
            <CardDescription>Private questions from each student. Pick a student to read and reply.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {batch.students.length === 0 ? (
              <EmptyState icon={<UsersIcon className="h-8 w-8" />} title="No students yet" />
            ) : (
              <>
                <DoubtStudentPicker
                  basePath={`/teacher/batches/${batch.id}`}
                  students={batch.students.map((m) => ({ id: m.student.id, name: m.student.name }))}
                  selectedStudentId={selectedStudentId!}
                  counts={doubtCounts}
                />
                <DoubtChat
                  viewer="teacher"
                  batchId={batch.id}
                  studentId={selectedStudentId!}
                  currentUserId={session!.user.id}
                  messages={doubtMessages}
                  readOnly={false}
                  allowAttachments={false}
                />
              </>
            )}
          </CardContent>
        </Card>
      )}
      {tab === 'discussion' && (
        <BatchDiscussion batchId={batch.id} userId={session!.user.id} isTeacher={true} />
      )}
    </div>
  );
}
