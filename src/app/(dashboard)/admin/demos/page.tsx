import { prisma } from '@/lib/prisma';
import { getInactiveUserIds } from '@/lib/user-status';
import { DEMO_INCLUDE, demoPeople } from '@/lib/demo';
import { formatIstDayLabel, formatIstTime, startOfTodayIst } from '@/lib/ist';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { buttonVariants } from '@/components/ui/button';
import { CalendarIcon, VideoIcon } from '@/components/ui/icons';
import { ConfirmAction } from '@/components/confirm-action';
import { cancelDemo } from './actions';
import { ScheduleDemoForm } from './schedule-demo-form';
import { DemoTeacherForm } from './demo-teacher-form';

// Admin → Demo classes: one-off demo classes with demo teachers and (often new) students, kept
// apart from batches and real teachers. Confirmation when booked, reminder 30 minutes before.
export default async function DemosPage() {
  const today = startOfTodayIst();
  const [teachers, allStudents, upcoming, past] = await Promise.all([
    prisma.demoTeacher.findMany({ orderBy: { name: 'asc' }, include: { _count: { select: { demos: true } } } }),
    prisma.user.findMany({ where: { role: 'STUDENT' }, orderBy: { name: 'asc' }, select: { id: true, name: true } }),
    prisma.demoClass.findMany({ where: { scheduledAt: { gte: today }, status: 'SCHEDULED' }, orderBy: { scheduledAt: 'asc' }, include: DEMO_INCLUDE }),
    prisma.demoClass.findMany({
      where: { OR: [{ scheduledAt: { lt: today } }, { status: { not: 'SCHEDULED' } }] },
      orderBy: { scheduledAt: 'desc' },
      take: 20,
      include: DEMO_INCLUDE,
    }),
  ]);
  const inactive = await getInactiveUserIds(allStudents.map((s) => s.id));
  const students = allStudents.filter((s) => !inactive.has(s.id));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Demo classes" description="One-off demo classes, kept apart from batches and your real teachers." />

      <Card>
        <CardHeader>
          <CardTitle>Schedule a demo</CardTitle>
        </CardHeader>
        <CardContent>
          <ScheduleDemoForm teachers={teachers.map((t) => ({ id: t.id, name: t.name }))} students={students} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            Upcoming <span className="font-normal text-ink-subtle">({upcoming.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {upcoming.length === 0 ? (
            <EmptyState icon={<CalendarIcon className="h-8 w-8" />} title="No demo classes scheduled" />
          ) : (
            <DemoTable demos={upcoming} />
          )}
        </CardContent>
      </Card>

      {past.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Past and cancelled</CardTitle>
          </CardHeader>
          <CardContent>
            <DemoTable demos={past} past />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Demo teachers</CardTitle>
          <CardDescription>Only for demo classes: no login, and not listed with your teachers or batches.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {teachers.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>WhatsApp</TableHead>
                  <TableHead className="text-right">Demos</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {teachers.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium text-ink">{t.name}</TableCell>
                    <TableCell>{t.email ?? '—'}</TableCell>
                    <TableCell>{t.phone ?? '—'}</TableCell>
                    <TableCell className="text-right tabular-nums">{t._count.demos}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <DemoTeacherForm />
        </CardContent>
      </Card>
    </div>
  );
}

type Demo = Awaited<ReturnType<typeof prisma.demoClass.findMany<{ include: typeof DEMO_INCLUDE }>>>[number];

function DemoTable({ demos, past = false }: { demos: Demo[]; past?: boolean }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>When (IST)</TableHead>
          <TableHead>Student</TableHead>
          <TableHead>Teacher</TableHead>
          <TableHead>Topic</TableHead>
          <TableHead>Messages</TableHead>
          <TableHead></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {demos.map((d) => {
          const people = demoPeople(d);
          return (
            <TableRow key={d.id}>
              <TableCell className="whitespace-nowrap font-medium text-ink">
                {formatIstDayLabel(d.scheduledAt)}, {formatIstTime(d.scheduledAt)}
              </TableCell>
              <TableCell>
                <p className="font-medium text-ink">
                  {people.student.name} {!d.studentId && <span className="text-xs font-normal text-ink-subtle">(new)</span>}
                </p>
                <p className="text-xs text-ink-subtle">{[people.student.emails[0], people.student.phone, people.student.parentPhone && `parent ${people.student.parentPhone}`].filter(Boolean).join(' · ')}</p>
              </TableCell>
              <TableCell>{people.teacher.name}</TableCell>
              <TableCell>{d.topic ?? '—'}</TableCell>
              <TableCell className="whitespace-nowrap text-xs">
                {d.status === 'CANCELLED' ? (
                  <Badge variant="danger">Cancelled</Badge>
                ) : (
                  <div className="flex flex-col gap-0.5">
                    <span>WhatsApp booked: {d.waConfirmedAt ? '✓' : 'sending…'}</span>
                    <span>Reminder: {d.reminderSentAt || d.waRemindedAt ? '✓ sent' : past ? '—' : 'at 30 min'}</span>
                  </div>
                )}
              </TableCell>
              <TableCell>
                {!past && d.status === 'SCHEDULED' && (
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <a href={d.meetLink} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
                      <VideoIcon className="h-4 w-4" />
                      Meet
                    </a>
                    <ConfirmAction action={cancelDemo} fields={{ demoId: d.id }} label="Cancel" question="Cancel this demo? No reminder goes out." confirmLabel="Yes, cancel" />
                  </div>
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
