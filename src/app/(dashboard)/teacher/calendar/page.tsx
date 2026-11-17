import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { istWeekStart } from '@/lib/ist';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { WeekCalendar, type CalendarEvent } from '@/components/week-calendar';
import { MyCalendarCard } from '@/components/my-calendar-card';
import { googleBusy } from '@/lib/google-busy';
import { formatIstTime } from '@/lib/ist';

// The teacher's week: classes of their batches and the ones they take for someone else, and, once
// they connect Google Calendar, the times they're busy there (free/busy only).
export default async function TeacherCalendarPage({ searchParams }: { searchParams: { week?: string; calendar?: string } }) {
  const session = await auth();
  const teacherId = session!.user.id;
  const start = istWeekStart(searchParams.week);

  const end = new Date(start.getTime() + 7 * 24 * 3600e3);
  const busy = await googleBusy(teacherId, start, end);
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
      <PageHeader
        title="Calendar"
        description="Your classes, week by week. Start a class from the Classes page. With Google Calendar connected, your classes go into it and your busy times there show here, so no class is moved onto them."
      />
      <MyCalendarCard userId={teacherId} result={searchParams.calendar} />
      <Card>
        <CardContent className="pt-6">
          <WeekCalendar
            start={start}
            events={classes.map((c): CalendarEvent => ({
              id: c.id,
              at: c.scheduledAt,
              title: c.batch.name,
              detail: c.topic ?? undefined,
              href: '/teacher/classes',
              kind: 'class',
              cancelled: c.status === 'CANCELLED',
            })).concat(
              busy.map((b, i): CalendarEvent => ({
                id: `busy-${i}`,
                at: b.start,
                title: 'Busy (Google Calendar)',
                detail: `until ${formatIstTime(b.end)}`,
                kind: 'busy',
              })),
            )}
          />
        </CardContent>
      </Card>
    </div>
  );
}
