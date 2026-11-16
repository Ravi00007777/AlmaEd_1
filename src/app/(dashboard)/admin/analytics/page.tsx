import { prisma } from '@/lib/prisma';
import { istYmd } from '@/lib/ist';
import { YMD } from '@/lib/availability';
import { studentRows, teacherRows, toCsv } from '@/lib/reports';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/form';
import { buttonVariants } from '@/components/ui/button';

type Search = { from?: string; to?: string };
const csvHref = (rows: (string | number | null)[][]) => `data:text/csv;charset=utf-8,${encodeURIComponent(toCsv(rows))}`;
const show = (v: number | null, suffix = '') => (v === null ? '—' : `${v}${suffix}`);

// Per teacher and per student for a date range (IST days, inclusive), with CSV downloads.
export default async function AdminAnalyticsPage({ searchParams }: { searchParams: Search }) {
  const today = istYmd(new Date());
  const from = searchParams.from && YMD.test(searchParams.from) ? searchParams.from : `${today.slice(0, 8)}01`;
  const to = searchParams.to && YMD.test(searchParams.to) && searchParams.to >= from ? searchParams.to : today;
  const start = new Date(`${from}T00:00:00+05:30`);
  const end = new Date(new Date(`${to}T00:00:00+05:30`).getTime() + 864e5);

  const [raw, users] = await Promise.all([
    prisma.class.findMany({
      where: { scheduledAt: { gte: start, lt: end }, status: { in: ['SCHEDULED', 'COMPLETED'] } },
      select: {
        status: true,
        scheduledAt: true,
        takenById: true,
        batch: { select: { teacherId: true } },
        attendance: { select: { studentId: true, present: true } },
        feedback: { select: { studentId: true, stars: true } },
        id: true,
        note: { select: { classId: true } },
        location: { select: { classId: true } },
        recording: { select: { status: true } },
      },
    }),
    prisma.user.findMany({ where: { role: { in: ['TEACHER', 'STUDENT'] } }, select: { id: true, name: true, role: true, isActive: true }, orderBy: { name: 'asc' } }),
  ]);
  // Class health from the AI class reports (Admin → Class reports).
  const scores = new Map(
    (await prisma.classTranscript.findMany({ where: { classId: { in: raw.map((c) => c.id) }, analysedAt: { not: null } }, select: { classId: true, analysis: true } })).map((t) => [
      t.classId,
      (t.analysis as { score?: number } | null)?.score ?? null,
    ]),
  );
  const classes = raw.map((c) => ({ ...c, health: scores.get(c.id) ?? null }));
  const teachers = teacherRows(classes);
  const students = studentRows(classes);
  const teacherList = users.filter((u) => u.role === 'TEACHER' && (u.isActive || teachers.has(u.id)));
  const studentList = users.filter((u) => u.role === 'STUDENT' && students.has(u.id));
  const range = `${from}_to_${to}`;

  const teacherCsv = [
    ['Teacher', 'Classes', 'Hours', 'Average rating', 'Ratings', 'Attendance %', 'Notes written %', 'Recorded %', 'Class health'],
    ...teacherList.map((t) => {
      const r = teachers.get(t.id);
      return [t.name, r?.classes ?? 0, r?.hours ?? 0, r?.rating ?? null, r?.ratings ?? 0, r?.attendance ?? null, r?.notes ?? null, r?.recorded ?? null, r?.health ?? null];
    }),
  ];
  const studentCsv = [['Student', 'Attended', 'Marked', 'Attendance %', 'Ratings given', 'Average rating'], ...studentList.map((s) => { const r = students.get(s.id)!; return [s.name, r.attended, r.marked, r.attendance, r.rated, r.rating]; })];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Analytics" description="Teachers and students for a date range. A class counts once it has ended; attendance is out of the classes marked. Recorded % is out of online classes; class health is the average score of the AI class reports." />

      <form className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          From
          <Input type="date" name="from" defaultValue={from} />
        </label>
        <label className="flex flex-col gap-1">
          To
          <Input type="date" name="to" defaultValue={to} />
        </label>
        <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
          Show
        </button>
      </form>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>Teachers</CardTitle>
            <a href={csvHref(teacherCsv)} download={`teachers_${range}.csv`} className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
              Download CSV
            </a>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                {teacherCsv[0].map((h) => (
                  <TableHead key={h}>{h}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {teacherList.map((t) => {
                const r = teachers.get(t.id);
                return (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium">{t.name}</TableCell>
                    <TableCell className="tabular-nums">{r?.classes ?? 0}</TableCell>
                    <TableCell className="tabular-nums">{r?.hours ?? 0}</TableCell>
                    <TableCell className="tabular-nums">{show(r?.rating ?? null, ' ★')}</TableCell>
                    <TableCell className="tabular-nums">{r?.ratings ?? 0}</TableCell>
                    <TableCell className="tabular-nums">{show(r?.attendance ?? null, '%')}</TableCell>
                    <TableCell className="tabular-nums">{show(r?.notes ?? null, '%')}</TableCell>
                    <TableCell className="tabular-nums">{show(r?.recorded ?? null, '%')}</TableCell>
                    <TableCell className="tabular-nums">{show(r?.health ?? null, '/100')}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>Students</CardTitle>
            <a href={csvHref(studentCsv)} download={`students_${range}.csv`} className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
              Download CSV
            </a>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {studentList.length === 0 ? (
            <p className="text-sm text-ink-muted">No attendance or ratings in this range yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {studentCsv[0].map((h) => (
                    <TableHead key={String(h)}>{h}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {studentList.map((s) => {
                  const r = students.get(s.id)!;
                  return (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell className="tabular-nums">{r.attended}</TableCell>
                      <TableCell className="tabular-nums">{r.marked}</TableCell>
                      <TableCell className="tabular-nums">{show(r.attendance, '%')}</TableCell>
                      <TableCell className="tabular-nums">{r.rated}</TableCell>
                      <TableCell className="tabular-nums">{show(r.rating, ' ★')}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
