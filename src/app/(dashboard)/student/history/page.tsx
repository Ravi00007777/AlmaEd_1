import Link from 'next/link';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { CLASS_MINUTES } from '@/lib/class-status';
import { formatIstDayLabel, formatIstTime } from '@/lib/ist';
import { tableView, type TableParams } from '@/lib/table-view';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { SortHead, TablePager, TableSearch } from '@/components/table-controls';

// Student → Past classes: every class of theirs that has ended in the last 12 months, with whether
// they came, and where the notes and recording are (their batch page). Search, a filter, sortable
// columns and pages like admin's lists (lib/table-view.ts).
export default async function StudentHistoryPage({ searchParams }: { searchParams: TableParams }) {
  const studentId = (await auth())!.user.id;
  const now = Date.now();
  const classes = await prisma.class.findMany({
    where: {
      batch: { students: { some: { studentId } } },
      status: { in: ['SCHEDULED', 'COMPLETED'] },
      scheduledAt: { gte: new Date(now - 365 * 864e5), lt: new Date(now - CLASS_MINUTES * 60e3) },
    },
    select: {
      id: true,
      scheduledAt: true,
      topic: true,
      batch: { select: { id: true, name: true, teacher: { select: { name: true } } } },
      takenBy: { select: { name: true } },
      attendance: { where: { studentId }, select: { present: true } },
      note: { select: { classId: true } },
      recording: { select: { status: true } },
    },
  });
  const came = (c: (typeof classes)[number]) => (c.attendance[0] ? (c.attendance[0].present ? 'present' : 'absent') : 'unmarked');
  const teacher = (c: (typeof classes)[number]) => c.takenBy?.name ?? c.batch.teacher.name;
  const path = '/student/history';
  const view = tableView(
    classes.filter((c) => !searchParams.came || came(c) === searchParams.came),
    searchParams,
    {
      search: (c) => [c.batch.name, c.topic, teacher(c)].filter(Boolean).join(' '),
      sorts: { date: (c) => c.scheduledAt.getTime(), batch: (c) => c.batch.name.trim().toLowerCase(), teacher: (c) => teacher(c).trim().toLowerCase() },
      sort: 'date',
      dir: 'desc',
    },
  );

  return (
    <div>
      <PageHeader title="Past classes" description="Your classes of the last 12 months. Notes and recordings are on each batch's page. Times are in IST." />
      <Card>
        <CardContent className="pt-5">
          <TableSearch
            path={path}
            params={searchParams}
            placeholder="Search batch, topic or teacher"
            filters={[{ name: 'came', label: 'Attendance', options: [['present', 'Present'], ['absent', 'Absent'], ['unmarked', 'Not marked']] }]}
          />
          <Table>
            <TableHeader>
              <TableRow>
                <SortHead label="Date" col="date" path={path} params={searchParams} view={view} />
                <SortHead label="Batch" col="batch" path={path} params={searchParams} view={view} />
                <SortHead label="Teacher" col="teacher" path={path} params={searchParams} view={view} />
                <TableHead>Topic</TableHead>
                <TableHead>You</TableHead>
                <TableHead>Notes and recording</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {view.total === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-ink-subtle">
                    No classes match.
                  </TableCell>
                </TableRow>
              )}
              {view.rows.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="tabular-nums">
                    {formatIstDayLabel(c.scheduledAt)}, {formatIstTime(c.scheduledAt)}
                  </TableCell>
                  <TableCell className="font-medium text-ink">{c.batch.name}</TableCell>
                  <TableCell>{teacher(c)}</TableCell>
                  <TableCell className="max-w-[14rem] truncate">{c.topic ?? '—'}</TableCell>
                  <TableCell>{{ present: 'Present', absent: <span className="text-warning">Absent</span>, unmarked: <span className="text-ink-subtle">Not marked</span> }[came(c)]}</TableCell>
                  <TableCell>
                    {c.note || c.recording?.status === 'RECORDED' ? (
                      <Link href={`/student/batches/${c.batch.id}`} className="text-primary-700 hover:underline">
                        {[c.note && 'Notes', c.recording?.status === 'RECORDED' && 'Recording'].filter(Boolean).join(' and ')}
                      </Link>
                    ) : (
                      <span className="text-ink-subtle">—</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePager path={path} params={searchParams} view={view} />
        </CardContent>
      </Card>
    </div>
  );
}
