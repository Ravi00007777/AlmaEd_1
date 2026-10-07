import Link from 'next/link';
import { auth } from '@/lib/auth';
import { MyCalendarCard } from '@/components/my-calendar-card';
import { ClassRow } from '@/components/class-row';
import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { buttonVariants } from '@/components/ui/button';
import { BookOpenIcon, ChevronRightIcon, VideoIcon } from '@/components/ui/icons';
import { formatIstDayLabel, formatIstTime } from '@/lib/ist';

export default async function StudentHomePage({ searchParams }: { searchParams: { calendar?: string } }) {
  const session = await auth();
  const studentId = session!.user.id;

  const memberships = await prisma.batchStudent.findMany({
    where: { studentId, batch: { archivedAt: null } },
    include: {
      batch: {
        include: {
          teacher: true,
          classes: {
            where: { status: 'SCHEDULED', scheduledAt: { gte: new Date() } },
            orderBy: { scheduledAt: 'asc' },
            take: 3,
          },
        },
      },
    },
  });

  // The soonest class across all batches, shown on top so joining is one tap.
  const next = memberships
    .flatMap(({ batch }) => batch.classes.slice(0, 1).map((cls) => ({ cls, batch })))
    .sort((a, b) => a.cls.scheduledAt.getTime() - b.cls.scheduledAt.getTime())[0];

  return (
    <div>
      <PageHeader title="My classes" description="Your batches and upcoming classes. Times are in IST." />
      {memberships.length === 0 ? (
        <Card>
          <div className="p-5">
            <EmptyState
              icon={<BookOpenIcon className="h-8 w-8" />}
              title="No batch assigned yet"
              description="Your admin will add you to a batch soon."
            />
          </div>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {next && (
            <Card className="border-primary-200 bg-primary-50/60">
              <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-primary-700">Next class</p>
                  <p className="mt-1 text-lg font-bold tracking-tight text-ink">
                    {formatIstDayLabel(next.cls.scheduledAt)}, {formatIstTime(next.cls.scheduledAt)} IST
                  </p>
                  <p className="mt-0.5 text-sm text-ink-muted">
                    {next.batch.name} with {next.batch.teacher.name}
                    {next.cls.topic && ` · ${next.cls.topic}`}
                  </p>
                </div>
                <a
                  href={next.cls.meetLink ?? next.batch.meetLink}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonVariants({ size: 'lg', className: 'w-full sm:w-auto' })}
                >
                  <VideoIcon className="h-5 w-5" />
                  Join class
                </a>
              </CardContent>
            </Card>
          )}
          {memberships.map(({ batch }) => (
            <Card key={batch.id}>
              <CardContent className="flex flex-col gap-3">
                <Link href={`/student/batches/${batch.id}`} className="group flex items-center justify-between gap-3">
                  <span>
                    <span className="block text-base font-semibold tracking-tight text-ink transition-colors group-hover:text-primary-600">
                      {batch.name}
                    </span>
                    <span className="text-sm text-ink-subtle">with {batch.teacher.name}</span>
                  </span>
                  <span className="flex flex-none items-center gap-1 text-sm font-medium text-primary-600">
                    Assignments & doubts
                    <ChevronRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
                {batch.classes.length === 0 ? (
                  <p className="rounded-md border border-dashed border-line bg-canvas px-3 py-3 text-center text-sm text-ink-subtle">No upcoming classes scheduled.</p>
                ) : (
                  <ul className="-mb-2 flex flex-col divide-y divide-line border-t border-line">
                    {batch.classes.map((cls) => (
                      <ClassRow key={cls.id} cls={cls} batchMeetLink={batch.meetLink} />
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <div className="mt-6">
        <MyCalendarCard userId={studentId} result={searchParams.calendar} />
      </div>
    </div>
  );
}
