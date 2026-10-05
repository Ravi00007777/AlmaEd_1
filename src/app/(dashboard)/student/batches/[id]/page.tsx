import { notFound } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { addCalendarUrl } from '@/lib/google-calendar';
import { ResourcesTable } from '@/components/resources-table';
import { attachResourceDueDates } from '@/lib/resource-due-dates';
import { getDoubtThread } from '@/lib/doubts';
import { DoubtChat } from '@/components/doubt-chat';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ClassStatusBadge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { BookOpenIcon, CalendarIcon, VideoIcon, ExternalLinkIcon } from '@/components/ui/icons';
import { formatIstDay, formatIstTime, startOfTodayIst } from '@/lib/ist';

export default async function StudentBatchPage({ params }: { params: { id: string } }) {
  const session = await auth();
  const studentId = session!.user.id;

  const membership = await prisma.batchStudent.findUnique({
    where: { batchId_studentId: { batchId: params.id, studentId } },
    include: {
      batch: {
        include: {
          teacher: true,
          classes: { where: { scheduledAt: { gte: startOfTodayIst() }, status: { not: 'REMOVED' } }, orderBy: { scheduledAt: 'asc' } },
          resources: { orderBy: { createdAt: 'desc' }, take: 20 },
        },
      },
    },
  });

  if (!membership || membership.batch.archivedAt) notFound();
  const { batch } = membership;

  const resources = await attachResourceDueDates(batch.resources);
  const doubtMessages = await getDoubtThread(batch.id, studentId);

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl text-ink">{batch.name}</h1>
            <p className="mt-1 text-sm text-ink-subtle">
              Teacher: {batch.teacher.name} · {batch.scheduleNote ?? 'No schedule note'}
            </p>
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
          <CardTitle>Classes</CardTitle>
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

      <Card>
        <CardHeader>
          <CardTitle>Assignments and tests</CardTitle>
        </CardHeader>
        <CardContent>
          <ResourcesTable resources={resources} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Doubts</CardTitle>
        </CardHeader>
        <CardContent>
          <DoubtChat
            batchId={batch.id}
            studentId={studentId}
            currentUserId={studentId}
            messages={doubtMessages}
            readOnly={false}
          />
        </CardContent>
      </Card>
    </div>
  );
}
