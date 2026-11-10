import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { istWeekStart } from '@/lib/ist';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Select } from '@/components/form';
import { buttonVariants } from '@/components/ui/button';
import { WeekCalendar, type CalendarEvent } from '@/components/week-calendar';

type Search = { week?: string; teacher?: string; batch?: string };

// Every batch class and demo class of a week, filtered by teacher or batch. A teacher's classes
// include the ones they took for someone else. Demos have their own teachers, so they show only
// without a filter.
export default async function AdminCalendarPage({ searchParams }: { searchParams: Search }) {
  const start = istWeekStart(searchParams.week);
  const end = new Date(start.getTime() + 7 * 24 * 3600e3);
  const teacher = searchParams.teacher?.slice(0, 40) || undefined;
  const batch = searchParams.batch?.slice(0, 40) || undefined;

  const where: Prisma.ClassWhereInput = {
    scheduledAt: { gte: start, lt: end },
    status: { not: 'REMOVED' },
    batch: { archivedAt: null },
    ...(batch && { batchId: batch }),
    ...(teacher && { OR: [{ batch: { teacherId: teacher } }, { takenById: teacher }] }),
  };
  const [classes, demos, teachers, batches] = await Promise.all([
    prisma.class.findMany({
      where,
      select: { id: true, scheduledAt: true, status: true, topic: true, batchId: true, batch: { select: { name: true, teacher: { select: { name: true } } } }, takenBy: { select: { name: true } } },
    }),
    teacher || batch
      ? []
      : prisma.demoClass.findMany({
          where: { scheduledAt: { gte: start, lt: end } },
          select: { id: true, scheduledAt: true, status: true, studentName: true, student: { select: { name: true } }, teacher: { select: { name: true } } },
        }),
    prisma.user.findMany({ where: { role: 'TEACHER', isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.batch.findMany({ where: { archivedAt: null }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
  ]);

  const events: CalendarEvent[] = [
    ...classes.map((c) => ({
      id: c.id,
      at: c.scheduledAt,
      title: c.batch.name,
      detail: [c.takenBy?.name ?? c.batch.teacher.name, c.topic].filter(Boolean).join(' · '),
      href: `/admin/batches/${c.batchId}`,
      kind: 'class' as const,
      cancelled: c.status === 'CANCELLED',
    })),
    ...demos.map((d) => ({
      id: d.id,
      at: d.scheduledAt,
      title: `Demo: ${d.student?.name ?? d.studentName ?? 'student'}`,
      detail: d.teacher.name,
      href: '/admin/demos',
      kind: 'demo' as const,
      cancelled: d.status === 'CANCELLED',
    })),
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Calendar" description="Every class and demo of the week. Click a class to open its batch." />
      <Card>
        <CardContent className="flex flex-col gap-5 pt-6">
          <form className="flex flex-wrap items-end gap-3 text-sm">
            {searchParams.week && <input type="hidden" name="week" value={searchParams.week} />}
            <label className="flex flex-col gap-1">
              Teacher
              <Select name="teacher" defaultValue={teacher ?? ''}>
                <option value="">All</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </label>
            <label className="flex flex-col gap-1">
              Batch
              <Select name="batch" defaultValue={batch ?? ''}>
                <option value="">All</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </label>
            <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
              Filter
            </button>
          </form>
          <WeekCalendar start={start} events={events} query={{ teacher, batch }} />
        </CardContent>
      </Card>
    </div>
  );
}
