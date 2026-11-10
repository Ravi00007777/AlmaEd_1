import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { istWeekStart } from '@/lib/ist';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { WeekCalendar } from '@/components/week-calendar';

// The teacher's week: classes of their batches and the ones they take for someone else.
export default async function TeacherCalendarPage({ searchParams }: { searchParams: { week?: string } }) {
  const session = await auth();
  const teacherId = session!.user.id;
  const start = istWeekStart(searchParams.week);

  const classes = await prisma.class.findMany({
    where: {
      scheduledAt: { gte: start, lt: new Date(start.getTime() + 7 * 24 * 3600e3) },
      status: { not: 'REMOVED' },
      batch: { archivedAt: null },
      OR: [{ batch: { teacherId } }, { takenById: teacherId }],
    },
    select: { id: true, scheduledAt: true, status: true, topic: true, batch: { select: { name: true } } },
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Calendar" description="Your classes, week by week. Start a class from the Classes page." />
      <Card>
        <CardContent className="pt-6">
          <WeekCalendar
            start={start}
            events={classes.map((c) => ({
              id: c.id,
              at: c.scheduledAt,
              title: c.batch.name,
              detail: c.topic ?? undefined,
              href: '/teacher/classes',
              kind: 'class',
              cancelled: c.status === 'CANCELLED',
            }))}
          />
        </CardContent>
      </Card>
    </div>
  );
}
