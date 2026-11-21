import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { calendarRange, DAY, type CalendarView } from '@/lib/calendar-layout';
import { CLASS_MINUTES } from '@/lib/class-status';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Calendar, type CalendarEvent } from '@/components/calendar';
import { MyCalendarCard } from '@/components/my-calendar-card';
import { googleBusy } from '@/lib/google-busy';

// The teacher's day, week or month: classes of their batches and the ones they take for someone
// else, and, once they connect Google Calendar, the times they're busy there (free/busy only).
export default async function TeacherCalendarPage({ searchParams }: { searchParams: { view?: string; date?: string; week?: string; calendar?: string } }) {
  const session = await auth();
  const teacherId = session!.user.id;
  const view: CalendarView = searchParams.view === 'day' || searchParams.view === 'week' || searchParams.view === 'month' ? searchParams.view : 'schedule';
  const range = calendarRange(view, searchParams.date ?? searchParams.week);
  const start = new Date(range.start);
  const end = new Date(range.start + range.days * DAY);
  const busy = await googleBusy(teacherId, start, end);
  const classes = await prisma.class.findMany({
    where: {
      scheduledAt: { gte: start, lt: end },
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
        description="Your classes by day, week or month. Start a class from the Classes page. With Google Calendar connected, your classes go into it and your busy times there show here, so no class is moved onto them."
      />
      <MyCalendarCard userId={teacherId} result={searchParams.calendar} />
      <Card>
        <CardContent className="pt-6">
          <Calendar
            view={view}
            ymd={range.ymd}
            events={classes.map((c): CalendarEvent => ({
              id: c.id,
              start: c.scheduledAt.getTime(),
              end: c.scheduledAt.getTime() + CLASS_MINUTES * 60e3,
              title: c.batch.name,
              detail: c.topic ?? undefined,
              href: '/teacher/classes',
              kind: c.topic?.startsWith('Test:') ? 'test' : 'class',
              cancelled: c.status === 'CANCELLED',
            })).concat(
              busy.map((b, i): CalendarEvent => ({
                id: `busy-${i}`,
                start: b.start.getTime(),
                end: b.end.getTime(),
                title: 'Busy (Google Calendar)',
                kind: 'busy',
              })),
            )}
          />
        </CardContent>
      </Card>
    </div>
  );
}
