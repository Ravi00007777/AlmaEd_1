import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BatchDiscussion } from '@/components/batch-discussion';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { addCalendarUrl } from '@/lib/google-calendar';
import { ResourcesTable } from '@/components/resources-table';
import { StudentHomeworkCard } from '@/components/homework-card';
import { attachResourceDueDates } from '@/lib/resource-due-dates';
import { getDoubtThread } from '@/lib/doubts';
import { DoubtChat } from '@/components/doubt-chat';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { PageTabs, pickTab } from '@/components/ui/fold';
import { EmptyState } from '@/components/ui/empty-state';
import { timeZonesOf } from '@/lib/time-zone';
import { ClassRow } from '@/components/class-row';
import { buttonVariants } from '@/components/ui/button';
import { BookOpenIcon, CalendarIcon, ChevronLeftIcon, VideoIcon, ExternalLinkIcon } from '@/components/ui/icons';
import { formatIstDayLabel, formatIstTime, startOfTodayIst } from '@/lib/ist';
import { ClassPlayer } from '@/components/class-player';
import { openLabel, platformOf } from '@/lib/platform';

// One part of the batch at a time.
const TABS = [
  { id: 'classes', label: 'Classes' },
  { id: 'assignments', label: 'Assignments' },
  { id: 'doubts', label: 'Ask a doubt' },
  { id: 'recordings', label: 'Recordings' },
  { id: 'discussion', label: 'Discussion' },
] as const;

export default async function StudentBatchPage({ params, searchParams }: { params: { id: string }; searchParams: { tab?: string } }) {
  const session = await auth();
  const studentId = session!.user.id;
  const tz = (await timeZonesOf([studentId])).get(studentId);

  const membership = await prisma.batchStudent.findUnique({
    where: { batchId_studentId: { batchId: params.id, studentId } },
    include: {
      batch: {
        include: {
          teacher: true,
          classes: { where: { scheduledAt: { gte: startOfTodayIst() }, status: { not: 'REMOVED' } }, orderBy: { scheduledAt: 'asc' }, include: { location: true } },
          resources: { orderBy: { createdAt: 'desc' }, take: 20 },
        },
      },
    },
  });

  if (!membership || membership.batch.archivedAt) notFound();
  const { batch } = membership;

  const resources = await attachResourceDueDates(batch.resources);
  const doubtMessages = await getDoubtThread(batch.id, studentId);
  // Recorded classes of this batch, newest first (the player itself checks access again).
  const recordings = await prisma.classRecording.findMany({
    where: { class: { batchId: batch.id }, status: { in: ['RECORDED', 'LIVE'] } },
    select: { classId: true, scheduledAt: true, class: { select: { topic: true } } },
    orderBy: { scheduledAt: 'desc' },
    take: 20,
  });

  const tab = pickTab(TABS, searchParams.tab);
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/student" className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-ink-subtle transition-colors hover:text-ink">
          <ChevronLeftIcon className="h-4 w-4" />
          My classes
        </Link>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-ink">{batch.name}</h1>
            <p className="mt-1 text-sm text-ink-subtle">
              with {batch.teacher.name}
              {batch.scheduleNote && ` · ${batch.scheduleNote}`}
            </p>
          </div>
          <a href={batch.meetLink} target="_blank" rel="noreferrer" className={buttonVariants({ className: 'flex-none' })}>
            <VideoIcon className="h-4 w-4" />
            {openLabel(platformOf(batch))}
          </a>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {batch.driveLink && (
            <a href={batch.driveLink} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
              <BookOpenIcon className="h-4 w-4" />
              Notes and assignments
              <ExternalLinkIcon className="h-3.5 w-3.5" />
            </a>
          )}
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

      <PageTabs tabs={TABS.filter((x) => x.id !== 'recordings' || recordings.length > 0)} current={tab} href={(id) => `/student/batches/${batch.id}?tab=${id}`} />
      {tab === 'classes' && (
        <Card>
          <CardHeader>
            <CardTitle>Classes</CardTitle>
          </CardHeader>
          <CardContent className="pt-2 sm:pt-3">
            {batch.classes.length === 0 ? (
              <EmptyState icon={<CalendarIcon className="h-8 w-8" />} title="No classes yet" description="Classes appear here once your admin schedules them." />
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {batch.classes.map((cls) => (
                  <ClassRow key={cls.id} cls={cls} batchMeetLink={batch.meetLink} place={cls.location?.address} showStatus tz={tz} />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
      {tab === 'assignments' && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Assignments and tests</CardTitle>
              <CardDescription>Shared by your teacher. Newest first.</CardDescription>
            </CardHeader>
            <CardContent>
              <ResourcesTable resources={resources} />
            </CardContent>
          </Card>
          <StudentHomeworkCard batchId={batch.id} studentId={studentId} />
        </>
      )}
      {tab === 'doubts' && (
        <Card>
          <CardHeader>
            <CardTitle>Doubts</CardTitle>
            <CardDescription>Ask your teacher privately. Only you, your teacher and admin can see this.</CardDescription>
          </CardHeader>
          <CardContent>
            <DoubtChat
              viewer="student"
              batchId={batch.id}
              studentId={studentId}
              currentUserId={studentId}
              messages={doubtMessages}
              readOnly={false}
            />
          </CardContent>
        </Card>
      )}
      {tab === 'recordings' && recordings.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Recordings</CardTitle>
              <CardDescription>Watch your earlier classes again. Only you, your teacher and admin can see them.</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col divide-y divide-line">
                {recordings.map((r) => (
                  <li key={r.classId} className="flex flex-col gap-2 py-3 text-sm">
                    <span className="flex flex-wrap items-baseline gap-2">
                      <span className="font-medium text-ink">{formatIstDayLabel(r.scheduledAt)}</span>
                      <span className="text-ink-subtle">{formatIstTime(r.scheduledAt)} IST</span>
                      {r.class?.topic && <span className="text-ink-muted">{r.class.topic}</span>}
                    </span>
                    <ClassPlayer classId={r.classId!} />
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
      )}
      {tab === 'discussion' && (
        <BatchDiscussion batchId={batch.id} userId={studentId} isTeacher={false} />
      )}
    </div>
  );
}
