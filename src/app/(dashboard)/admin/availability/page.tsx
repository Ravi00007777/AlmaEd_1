import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { WEEKDAYS, dayBlocked, freeTeachers, toMin } from '@/lib/availability';
import { subjectsByTeacher } from '@/lib/teacher-subjects';
import { formatIstDayLabel, formatIstTime, istYmd } from '@/lib/ist';
import { addHoliday, removeHoliday } from './actions';
import { CLASS_MINUTES } from '@/lib/class-status';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select, SubmitButton } from '@/components/form';
import { buttonVariants } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

type Search = { weekday?: string; time?: string; minutes?: string; subject?: string };

// Who can take a class at a weekly time: free hours the teachers marked, minus their batches'
// weekly slots. Below, every teacher's week.
export default async function AdminAvailabilityPage({ searchParams }: { searchParams: Search }) {
  const weekday = Number(searchParams.weekday);
  const time = searchParams.time ?? '';
  const minutes = Math.min(Math.max(Number(searchParams.minutes) || CLASS_MINUTES, 15), 240);
  const asked = Number.isInteger(weekday) && weekday >= 0 && weekday <= 6 && !Number.isNaN(toMin(time));

  const today = istYmd(new Date());
  const [teachers, windows, slots, holidays, leaves, upcoming, subjects] = await Promise.all([
    prisma.user.findMany({ where: { role: 'TEACHER', isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.teacherAvailability.findMany({ orderBy: [{ weekday: 'asc' }, { start: 'asc' }] }),
    prisma.weeklySlot.findMany({ where: { batch: { archivedAt: null } }, select: { weekday: true, time: true, batch: { select: { teacherId: true } } } }),
    prisma.holiday.findMany({ where: { date: { gte: today } }, orderBy: { date: 'asc' } }),
    prisma.teacherLeave.findMany({ where: { to: { gte: today } }, include: { teacher: { select: { name: true } } }, orderBy: { from: 'asc' } }),
    prisma.class.findMany({
      where: { status: 'SCHEDULED', scheduledAt: { gte: new Date(), lt: new Date(Date.now() + 60 * 864e5) }, batch: { archivedAt: null } },
      select: { id: true, scheduledAt: true, takenById: true, batchId: true, batch: { select: { name: true, teacherId: true } } },
      orderBy: { scheduledAt: 'asc' },
    }),
    subjectsByTeacher(),
  ]);
  // Teachers' subjects (Admin → Teachers → a teacher), to find a free teacher for one subject.
  const allSubjects = [...new Set([...subjects.values()].flat())].sort();
  const subject = allSubjects.find((x) => x === searchParams.subject) ?? '';
  const teaches = (id: string) => !subject || (subjects.get(id) ?? []).includes(subject);
  // Upcoming classes (60 days) on a holiday or their teacher's leave, to move or cancel.
  const clashes = upcoming.flatMap((c) => {
    const why = dayBlocked(istYmd(c.scheduledAt), c.takenById ?? c.batch.teacherId, holidays, leaves);
    return why ? [{ ...c, why }] : [];
  });
  const busy = slots.map((s) => ({ teacherId: s.batch.teacherId, weekday: s.weekday, time: s.time }));
  const free = asked ? freeTeachers(windows, busy, weekday, time, minutes, CLASS_MINUTES) : null;
  const hours = (teacherId: string, day: number) =>
    windows
      .filter((w) => w.teacherId === teacherId && w.weekday === day)
      .map((w) => `${w.start}–${w.end}`)
      .join(', ');

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Availability" description="Find a teacher for a new batch time, and keep holidays and leave in view. Times in IST." />

      <Card>
        <CardHeader>
          <CardTitle>Who is free?</CardTitle>
          <CardDescription>Teachers whose free hours cover the class and who have no batch class at that time, optionally for one subject.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form className="flex flex-wrap items-end gap-3 text-sm">
            <label className="flex flex-col gap-1">
              Day
              <Select name="weekday" defaultValue={asked ? String(weekday) : '1'}>
                {WEEKDAYS.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </Select>
            </label>
            <label className="flex flex-col gap-1">
              Time
              <Input type="time" name="time" required defaultValue={time || '17:00'} />
            </label>
            <label className="flex flex-col gap-1">
              Minutes
              <Input type="number" name="minutes" min={15} max={240} step={15} defaultValue={minutes} className="w-24" />
            </label>
            {allSubjects.length > 0 && (
              <label className="flex flex-col gap-1">
                Subject
                <Select name="subject" defaultValue={subject}>
                  <option value="">Any</option>
                  {allSubjects.map((x) => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                </Select>
              </label>
            )}
            <button type="submit" className={buttonVariants({ variant: 'primary', size: 'sm' })}>
              Find
            </button>
          </form>
          {free &&
            (teachers.filter((t) => free.has(t.id) && teaches(t.id)).length === 0 ? (
              <p className="text-sm text-ink-muted">Nobody{subject ? ` who teaches ${subject}` : ''} is free then.</p>
            ) : (
              <ul className="flex flex-wrap gap-2 text-sm">
                {teachers
                  .filter((t) => free.has(t.id) && teaches(t.id))
                  .map((t) => (
                    <li key={t.id} className="rounded-md border border-success-line bg-success-soft px-2.5 py-1 font-medium text-ink">
                      {t.name}
                      {subjects.get(t.id)?.length ? <span className="font-normal text-ink-muted"> · {subjects.get(t.id)!.join(', ')}</span> : null}
                    </li>
                  ))}
              </ul>
            ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Teachers’ free hours</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Teacher</TableHead>
                {WEEKDAYS.map((d) => (
                  <TableHead key={d}>{d.slice(0, 3)}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {teachers.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="font-medium">{t.name}</TableCell>
                  {WEEKDAYS.map((d, i) => (
                    <TableCell key={d} className="whitespace-nowrap tabular-nums text-xs text-ink-muted">
                      {hours(t.id, i) || '—'}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Classes on holidays or leave</CardTitle>
          <CardDescription>Upcoming classes (next 60 days) that fall on a holiday or their teacher’s leave. Open the batch to move or cancel them.</CardDescription>
        </CardHeader>
        <CardContent>
          {clashes.length === 0 ? (
            <p className="text-sm text-ink-muted">None.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line text-sm">
              {clashes.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span>
                    <span className="font-medium text-ink">{c.batch.name}</span>{' '}
                    <span className="text-ink-muted">
                      {formatIstDayLabel(c.scheduledAt)}, {formatIstTime(c.scheduledAt)}
                    </span>{' '}
                    <span className="text-warning">· {c.why}</span>
                  </span>
                  <Link href={`/admin/batches/${c.batchId}`} className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                    Open batch
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Holidays</CardTitle>
            <CardDescription>Days nobody teaches. Classes can’t be moved onto them.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <form action={addHoliday} className="flex flex-wrap items-end gap-3 text-sm">
              <label className="flex flex-col gap-1">
                Date
                <Input type="date" name="date" required />
              </label>
              <label className="flex min-w-40 flex-1 flex-col gap-1">
                Name
                <Input name="name" required maxLength={80} placeholder="e.g. Diwali" />
              </label>
              <SubmitButton>Add</SubmitButton>
            </form>
            {holidays.length > 0 && (
              <ul className="flex flex-col divide-y divide-line border-t border-line text-sm">
                {holidays.map((h) => (
                  <li key={h.id} className="flex items-center justify-between py-2">
                    <span>
                      <span className="tabular-nums text-ink-muted">{h.date}</span> <span className="font-medium text-ink">{h.name}</span>
                    </span>
                    <form action={removeHoliday}>
                      <input type="hidden" name="id" value={h.id} />
                      <button type="submit" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                        Remove
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Teachers’ leave</CardTitle>
            <CardDescription>Teachers add these on their Availability page.</CardDescription>
          </CardHeader>
          <CardContent>
            {leaves.length === 0 ? (
              <p className="text-sm text-ink-muted">No upcoming leave.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line text-sm">
                {leaves.map((l) => (
                  <li key={l.id} className="py-2">
                    <span className="font-medium text-ink">{l.teacher.name}</span>{' '}
                    <span className="tabular-nums text-ink-muted">{l.from === l.to ? l.from : `${l.from} to ${l.to}`}</span>
                    {l.note && <span className="text-ink-subtle"> · {l.note}</span>}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
