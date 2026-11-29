import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { istWeekStart } from '@/lib/ist';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/form';
import { buttonVariants } from '@/components/ui/button';
import { WeekCalendar, type CalendarEvent } from '@/components/week-calendar';
import Link from 'next/link';
import { conflicts } from '@/lib/class-conflicts';
import { formatIstDayLabel, formatIstTime } from '@/lib/ist';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { GoogleImportCard } from './google-import-card';

// calendar, fetch, imported, skipped: the Google Calendar import card (google-import-card.tsx).
type Search = { week?: string; teacher?: string; batch?: string; calendar?: string; fetch?: string; imported?: string; skipped?: string };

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
  const [classes, demos, teachers, batches, upcoming] = await Promise.all([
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
    // Next 30 days, any week shown, for the clash list.
    prisma.class.findMany({
      where: { status: 'SCHEDULED', scheduledAt: { gte: new Date(), lt: new Date(Date.now() + 30 * 864e5) }, batch: { archivedAt: null } },
      select: { id: true, scheduledAt: true, takenById: true, batchId: true, takenBy: { select: { name: true } }, batch: { select: { name: true, teacherId: true, teacher: { select: { name: true } } } } },
    }),
  ]);
  const clashes = conflicts(upcoming);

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
      {clashes.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Clashes in the next 30 days</CardTitle>
            <CardDescription>The same teacher has two classes within an hour. Move or reassign one from its batch.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col divide-y divide-line text-sm">
              {clashes.map(([a, b]) => (
                <li key={`${a.id}-${b.id}`} className="flex flex-col gap-1 py-2.5">
                  <span className="font-medium text-warning">{a.takenBy?.name ?? a.batch.teacher.name}</span>
                  {[a, b].map((c) => (
                    <Link key={c.id} href={`/admin/batches/${c.batchId}`} className="text-ink-muted hover:text-ink hover:underline">
                      {formatIstDayLabel(c.scheduledAt)}, {formatIstTime(c.scheduledAt)} · {c.batch.name}
                    </Link>
                  ))}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
      <GoogleImportCard
        batches={batches}
        fetchNow={searchParams.fetch === '1'}
        note={searchParams.calendar}
        imported={searchParams.imported}
        skipped={searchParams.skipped}
      />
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
