import { prisma } from '@/lib/prisma';
import { CLASS_MINUTES } from '@/lib/class-status';
import { formatIstDayLabel, formatIstTime, istYmd, startOfTodayIst } from '@/lib/ist';
import { PageHeader } from '@/components/ui/page-header';
import { AreaCard, AreaRow, AreaStat } from '@/components/area-card';
import { liveBatch } from '@/lib/workspace';

// Admin → Schedule: the area's overview, like the reference app's calendar dashboard. Today's
// classes, classes still waiting for attendance, requests to decide, and who is away today.
export default async function ScheduleOverviewPage() {
  const now = new Date();
  const today = startOfTodayIst();
  const ymd = istYmd(now);
  const live = { status: { in: ['SCHEDULED', 'COMPLETED'] as ('SCHEDULED' | 'COMPLETED')[] }, batch: liveBatch() };
  const select = { id: true, scheduledAt: true, topic: true, batch: { select: { id: true, name: true, teacher: { select: { name: true } } } } };
  const [todays, unmarked, moves, extras, demos, away] = await Promise.all([
    prisma.class.findMany({ where: { ...live, scheduledAt: { gte: today, lt: new Date(today.getTime() + 864e5) } }, orderBy: { scheduledAt: 'asc' }, select }),
    prisma.class.findMany({
      where: { ...live, scheduledAt: { gte: new Date(now.getTime() - 7 * 864e5), lt: new Date(now.getTime() - CLASS_MINUTES * 60e3) }, attendance: { none: {} } },
      orderBy: { scheduledAt: 'desc' },
      select,
    }),
    prisma.rescheduleRequest.count({ where: { status: 'PENDING' } }),
    prisma.classBooking.count({ where: { status: 'PENDING', at: { gt: now } } }),
    prisma.demoRequest.count({ where: { status: 'NEW' } }),
    prisma.teacherLeave.findMany({ where: { from: { lte: ymd }, to: { gte: ymd } }, select: { id: true, to: true, teacher: { select: { name: true } } } }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Schedule" description="Today at a glance, and what is waiting for you. Times are in IST." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AreaStat label="Classes today" value={todays.length} href="/admin/calendar" />
        <AreaStat label="Moves to approve" value={moves} href="/admin/reschedules" />
        <AreaStat label="Extra class requests" value={extras} href="/admin/reschedules" />
        <AreaStat label="New demo requests" value={demos} href="/admin/demos" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <AreaCard title="Today's classes" count={todays.length} href="/admin/calendar" empty="No classes today.">
          {todays.map((c) => (
            <AreaRow key={c.id} href={`/admin/batches/${c.batch.id}`} title={`${formatIstTime(c.scheduledAt)} · ${c.batch.name}`} meta={c.batch.teacher.name} />
          ))}
        </AreaCard>
        <AreaCard title="Waiting for attendance" count={unmarked.length} empty="Every class of the last 7 days has its attendance.">
          {unmarked.slice(0, 8).map((c) => (
            <AreaRow key={c.id} href={`/admin/batches/${c.batch.id}`} title={c.batch.name} meta={`${formatIstDayLabel(c.scheduledAt)}, ${formatIstTime(c.scheduledAt)} · ${c.batch.teacher.name}`} />
          ))}
        </AreaCard>
        <AreaCard title="Teachers away today" count={away.length} href="/admin/availability" empty="Nobody is on leave today.">
          {away.map((l) => (
            <AreaRow key={l.id} href="/admin/availability" title={l.teacher.name} meta={`until ${l.to}`} />
          ))}
        </AreaCard>
      </div>
    </div>
  );
}
