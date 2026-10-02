import Link from 'next/link';
import { auth } from '@/lib/auth';
import { MyCalendarCard } from '@/components/my-calendar-card';
import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { buttonVariants } from '@/components/ui/button';
import { BookOpenIcon, UsersIcon, VideoIcon } from '@/components/ui/icons';
import { formatIstDay, formatIstTime } from '@/lib/ist';

export default async function TeacherHomePage({ searchParams }: { searchParams: { calendar?: string } }) {
  const session = await auth();
  const teacherId = session!.user.id;

  const batches = await prisma.batch.findMany({
    where: { teacherId, archivedAt: null },
    include: {
      students: true,
      classes: {
        where: { status: 'SCHEDULED', scheduledAt: { gte: new Date() } },
        orderBy: { scheduledAt: 'asc' },
        take: 3,
      },
    },
  });

  return (
    <div>
      <PageHeader title="My batches" />
      <MyCalendarCard userId={teacherId} result={searchParams.calendar} />
      {batches.length === 0 ? (
        <Card>
          <div className="p-5">
            <EmptyState
              icon={<BookOpenIcon className="h-8 w-8" />}
              title="No batches assigned yet"
              description="Check with your admin."
            />
          </div>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {batches.map((batch) => (
            <Card key={batch.id} className="border-l-4 border-l-accent-bright">
              <CardContent className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <Link href={`/teacher/batches/${batch.id}`} className="text-base font-semibold tracking-tight text-ink transition-colors hover:text-primary-600">
                    {batch.name}
                  </Link>
                  <span className="flex items-center gap-1.5 text-sm text-ink-subtle">
                    <UsersIcon className="h-4 w-4" />
                    {batch.students.length} students
                  </span>
                </div>
                {batch.classes.length === 0 ? (
                  <p className="rounded-md border border-dashed border-line bg-canvas px-3 py-3 text-center text-sm text-ink-subtle">No upcoming classes scheduled.</p>
                ) : (
                  <ul className="-mb-2 flex flex-col divide-y divide-line">
                    {batch.classes.map((cls) => (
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
                        <a href={cls.meetLink ?? batch.meetLink} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'primary', size: 'sm', className: 'ml-auto' })}>
                          <VideoIcon className="h-4 w-4" />
                          Join
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
