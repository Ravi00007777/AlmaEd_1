import { notFound } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { addCalendarUrl } from '@/lib/google-calendar';
import { ResourcesTable } from '@/components/resources-table';
import { attachResourceDueDates } from '@/lib/resource-due-dates';
import { getDoubtThread, getDoubtCounts } from '@/lib/doubts';
import { DoubtChat } from '@/components/doubt-chat';
import { DoubtStudentPicker } from '@/components/doubt-student-picker';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState } from '@/components/ui/empty-state';
import { ClassStatusBadge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { BookOpenIcon, UsersIcon, CalendarIcon, VideoIcon, ExternalLinkIcon } from '@/components/ui/icons';
import { formatIstDay, formatIstTime, startOfTodayIst } from '@/lib/ist';

export default async function TeacherBatchPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { student?: string };
}) {
  const session = await auth();

  const batch = await prisma.batch.findUnique({
    where: { id: params.id },
    include: {
      students: { include: { student: true } },
      classes: { where: { scheduledAt: { gte: startOfTodayIst() }, status: { not: 'REMOVED' } }, orderBy: { scheduledAt: 'asc' } },
      resources: { orderBy: { createdAt: 'desc' }, take: 20 },
    },
  });

  if (!batch || batch.archivedAt || batch.teacherId !== session?.user.id) notFound();

  const resources = await attachResourceDueDates(batch.resources);

  const selectedStudentId = searchParams.student ?? batch.students[0]?.student.id;
  const doubtCounts = await getDoubtCounts(batch.id);
  const doubtMessages = selectedStudentId ? await getDoubtThread(batch.id, selectedStudentId) : [];

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl text-ink">{batch.name}</h1>
            <p className="mt-1 text-sm text-ink-subtle">{batch.scheduleNote ?? 'No schedule note'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {batch.driveLink && (
              <a
                href={batch.driveLink}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ variant: 'secondary' })}
              >
                <BookOpenIcon className="h-4 w-4" />
                Assignment and notes docs
                <ExternalLinkIcon className="h-3.5 w-3.5" />
              </a>
            )}
            <a
              href={batch.meetLink}
              target="_blank"
              rel="noreferrer"
              className={buttonVariants({ variant: 'secondary' })}
            >
              <VideoIcon className="h-4 w-4" />
              Open Meet link
              <ExternalLinkIcon className="h-3.5 w-3.5" />
            </a>
            {batch.googleCalendarId && (
              // The batch's own Google Calendar, shared with its teacher and families: added once, then it updates itself.
              <a href={addCalendarUrl(batch.googleCalendarId)} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'secondary' })}>
                <CalendarIcon className="h-4 w-4" />
                Add to my Google Calendar
              </a>
            )}
            {/* The next 30 days as a .ics file to import into Google/Apple Calendar or Outlook. */}
            <a href={`/api/batches/${batch.id}/calendar`} download className={buttonVariants({ variant: 'secondary' })}>
              <CalendarIcon className="h-4 w-4" />
              Add next 30 days to calendar
            </a>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Students</CardTitle>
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

      <Card>
        <CardHeader>
          <CardTitle>Upcoming classes</CardTitle>
        </CardHeader>
        <CardContent>
          {batch.classes.length === 0 ? (
            <EmptyState icon={<CalendarIcon className="h-8 w-8" />} title="No classes yet" />
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {batch.classes.map((cls) => {
                // Joinable while scheduled, from upcoming until 2 hours after the start.
                const joinable =
                  cls.status === 'SCHEDULED' && new Date(cls.scheduledAt).getTime() > Date.now() - 2 * 60 * 60 * 1000;
                return (
                  <li key={cls.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 text-sm">
                    <span className="flex min-w-[9.5rem] items-baseline gap-2">
                      <span className="font-semibold text-ink">{formatIstDay(cls.scheduledAt)}</span>
                      <span className="text-ink-subtle">{formatIstTime(cls.scheduledAt)} IST</span>
                    </span>
                    {cls.topic && (
                      <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent ring-1 ring-inset ring-accent/20">
                        {cls.topic}
                      </span>
                    )}
                    <ClassStatusBadge status={cls.status} scheduledAt={cls.scheduledAt} />
                    {joinable && (
                      <a
                        href={cls.meetLink ?? batch.meetLink}
                        target="_blank"
                        rel="noreferrer"
                        className={buttonVariants({ size: 'sm', className: 'ml-auto' })}
                      >
                        <VideoIcon className="h-4 w-4" />
                        Join
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Uploading resources is hidden for now: assignments go through the batch's Drive folder
          (set by admin). Put <UploadResourceForm batchId={batch.id} /> back here to restore it. */}
      <Card>
        <CardHeader>
          <CardTitle>Assignments</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3 text-sm text-ink-muted">
          {batch.driveLink ? (
            <>
              <span>Share assignments and notes, and collect submissions, in this batch&rsquo;s docs.</span>
              <a href={batch.driveLink} target="_blank" rel="noreferrer" className={buttonVariants({ size: 'sm' })}>
                Assignment and notes docs
              </a>
            </>
          ) : (
            <span>The admin hasn&rsquo;t added this batch&rsquo;s assignment and notes docs yet.</span>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Shared so far</CardTitle>
        </CardHeader>
        <CardContent>
          <ResourcesTable resources={resources} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Doubts</CardTitle>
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
    </div>
  );
}
