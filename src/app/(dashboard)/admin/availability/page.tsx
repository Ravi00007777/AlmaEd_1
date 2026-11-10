import { prisma } from '@/lib/prisma';
import { WEEKDAYS, freeTeachers, toMin } from '@/lib/availability';
import { CLASS_MINUTES } from '@/lib/class-status';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/form';
import { buttonVariants } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

type Search = { weekday?: string; time?: string; minutes?: string };

// Who can take a class at a weekly time: free hours the teachers marked, minus their batches'
// weekly slots. Below, every teacher's week.
export default async function AdminAvailabilityPage({ searchParams }: { searchParams: Search }) {
  const weekday = Number(searchParams.weekday);
  const time = searchParams.time ?? '';
  const minutes = Math.min(Math.max(Number(searchParams.minutes) || CLASS_MINUTES, 15), 240);
  const asked = Number.isInteger(weekday) && weekday >= 0 && weekday <= 6 && !Number.isNaN(toMin(time));

  const [teachers, windows, slots] = await Promise.all([
    prisma.user.findMany({ where: { role: 'TEACHER', isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.teacherAvailability.findMany({ orderBy: [{ weekday: 'asc' }, { start: 'asc' }] }),
    prisma.weeklySlot.findMany({ where: { batch: { archivedAt: null } }, select: { weekday: true, time: true, batch: { select: { teacherId: true } } } }),
  ]);
  const busy = slots.map((s) => ({ teacherId: s.batch.teacherId, weekday: s.weekday, time: s.time }));
  const free = asked ? freeTeachers(windows, busy, weekday, time, minutes, CLASS_MINUTES) : null;
  const hours = (teacherId: string, day: number) =>
    windows
      .filter((w) => w.teacherId === teacherId && w.weekday === day)
      .map((w) => `${w.start}–${w.end}`)
      .join(', ');

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Availability" description="Find a teacher for a new batch time. Teachers mark their free hours on their Availability page. Times in IST." />

      <Card>
        <CardHeader>
          <CardTitle>Who is free?</CardTitle>
          <CardDescription>Teachers whose free hours cover the class and who have no batch class at that time.</CardDescription>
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
            <button type="submit" className={buttonVariants({ variant: 'primary', size: 'sm' })}>
              Find
            </button>
          </form>
          {free &&
            (free.size === 0 ? (
              <p className="text-sm text-ink-muted">Nobody is free then.</p>
            ) : (
              <ul className="flex flex-wrap gap-2 text-sm">
                {teachers
                  .filter((t) => free.has(t.id))
                  .map((t) => (
                    <li key={t.id} className="rounded-md border border-success-line bg-success-soft px-2.5 py-1 font-medium text-ink">
                      {t.name}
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
    </div>
  );
}
