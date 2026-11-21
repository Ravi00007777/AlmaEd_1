import Link from 'next/link';
import { auth } from '@/lib/auth';
import { greeting } from '@/lib/greeting';
import { MyCalendarCard } from '@/components/my-calendar-card';
import { ClassRow } from '@/components/class-row';
import { NextClassCard } from '@/components/next-class-card';
import { prisma } from '@/lib/prisma';
import { PushButton } from '@/components/push-button';
import { vapidKeys } from '@/lib/push';
import { PageHeader } from '@/components/ui/page-header';
import { teachesBatch } from '@/lib/co-teacher';
import { OnboardingCard } from '@/components/onboarding-card';
import { AgreementCard } from '@/components/agreement-card';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select, SubmitButton } from '@/components/form';
import { addCreditPack } from '@/lib/credit-actions';
import { creditBalances } from '@/lib/credits';
import { teacherRestrictions } from '@/lib/teacher-restrictions';
import { EmptyState } from '@/components/ui/empty-state';
import { BookOpenIcon, ChevronRightIcon, UsersIcon } from '@/components/ui/icons';
import { navItems } from '@/lib/nav';
import { count, Workspace, type Task } from '@/components/workspace';
import { missingNotesWhere } from '@/components/missing-notes-card';
import { canDecide } from '@/lib/reschedule';
import { adminOnlyStudents } from '@/lib/reschedule-rules';

export default async function TeacherHomePage({ searchParams }: { searchParams: { calendar?: string } }) {
  const session = await auth();
  const teacherId = session!.user.id;

  const batches = await prisma.batch.findMany({
    where: { ...teachesBatch(teacherId), archivedAt: null },
    include: {
      students: { include: { student: { select: { id: true, name: true } } } },
      classes: {
        where: { status: 'SCHEDULED', scheduledAt: { gte: new Date() } },
        orderBy: { scheduledAt: 'asc' },
        take: 3,
        include: { location: true },
      },
    },
  });

  // Admin may let teachers add class credits for their own students.
  const students = [...new Map(batches.flatMap((b) => b.students.map((s) => [s.student.id, s.student]))).values()].sort((a, b) => a.name.localeCompare(b.name));
  const credits = (await teacherRestrictions()).credits && students.length ? await creditBalances(students.map((s) => s.id)) : null;

  // What's waiting for the teacher: students' requests they may accept, extra class requests, notes to write.
  const [moveRequests, extras, noNotes, adminOnly, restrictions] = await Promise.all([
    prisma.rescheduleRequest.findMany({
      where: { status: 'PENDING', requestedBy: { role: 'STUDENT' }, class: { batch: { teacherId } } },
      select: { class: { select: { batch: { select: { students: { select: { studentId: true } } } } } } },
    }),
    prisma.classBooking.count({ where: { status: 'PENDING', at: { gt: new Date() }, batch: { teacherId } } }),
    prisma.class.count({ where: missingNotesWhere(teacherId) }),
    adminOnlyStudents(),
    teacherRestrictions(),
  ]);
  const moves = moveRequests.filter((r) =>
    canDecide({ role: 'TEACHER', id: teacherId }, { requestedByRole: 'STUDENT', teacherId, studentIds: r.class.batch.students.map((s) => s.studentId) }, { adminOnly, noScheduling: restrictions.scheduling }),
  ).length;
  const tasks = [
    moves && { href: '/teacher/classes', label: count(moves, 'request') + ' to move a class', hint: 'Accept or decline' },
    extras && { href: '/teacher/classes', label: count(extras, 'extra class request'), hint: 'Waiting for you' },
    noNotes && { href: '/teacher/classes', label: `${count(noNotes, 'class', 'classes')} without notes`, hint: 'Add what you covered and the homework' },
  ].filter((t): t is Task => !!t);

  // The soonest class across all batches, shown on top so joining is one tap.
  const next = batches
    .flatMap((batch) => batch.classes.slice(0, 1).map((cls) => ({ cls, batch })))
    .sort((a, b) => a.cls.scheduledAt.getTime() - b.cls.scheduledAt.getTime())[0];

  return (
    <div>
      <PageHeader title={greeting(session?.user.name)} description="Your batches and upcoming classes. Times are in IST." />
      <div className="mb-4">
        <PushButton publicKey={(await vapidKeys()).publicKey} />
      </div>
      <Workspace tiles={navItems('TEACHER', ['/teacher/classes', '/teacher/calendar', '/teacher/quizzes', '/teacher/availability', '/teacher/earnings', '/teacher/profile'])} tasks={tasks} />
      <OnboardingCard userId={teacherId} role="TEACHER" />
      <AgreementCard userId={teacherId} audience="TEACHER" />
      {batches.length === 0 ? (
        <Card>
          <div className="p-5">
            <EmptyState
              icon={<BookOpenIcon className="h-8 w-8" />}
              title="No batches assigned yet"
              description="Check with your admin."
            />
          </div>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {next && (
            <NextClassCard
              scheduledAt={next.cls.scheduledAt}
              meetLink={next.cls.meetLink ?? next.batch.meetLink}
              detail={`${next.batch.name}${next.cls.topic ? ` · ${next.cls.topic}` : ''}`}
            />
          )}
          {batches.map((batch) => (
            <Card key={batch.id}>
              <CardContent className="flex flex-col gap-3">
                <Link href={`/teacher/batches/${batch.id}`} className="group flex items-center justify-between gap-3">
                  <span>
                    <span className="block text-base font-semibold tracking-tight text-ink transition-colors group-hover:text-primary-600">
                      {batch.name}
                    </span>
                    <span className="flex items-center gap-1.5 text-sm text-ink-subtle">
                      <UsersIcon className="h-4 w-4" />
                      {batch.students.length} {batch.students.length === 1 ? 'student' : 'students'}
                    </span>
                  </span>
                  <span className="flex flex-none items-center gap-1 text-sm font-medium text-primary-600">
                    Students & doubts
                    <ChevronRightIcon className="h-4 w-4" />
                  </span>
                </Link>
                {batch.classes.length === 0 ? (
                  <p className="rounded-md border border-dashed border-line bg-canvas px-3 py-3 text-center text-sm text-ink-subtle">No upcoming classes scheduled.</p>
                ) : (
                  <ul className="-mb-2 flex flex-col divide-y divide-line border-t border-line">
                    {batch.classes.map((cls) => (
                      <ClassRow key={cls.id} cls={cls} batchMeetLink={batch.meetLink} place={cls.location?.address} />
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {credits && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Class credits</CardTitle>
            <CardDescription>Add a pack of prepaid classes for one of your students, or a minus number to take credits off (e.g. −1 for a late cancellation). Each class that ends uses one.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <form action={addCreditPack} className="flex flex-wrap items-end gap-3 text-sm">
              <label className="flex flex-col gap-1">
                Student
                <Select name="studentId" required>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                      {credits.has(s.id) ? ` (${credits.get(s.id)!.left} left)` : ''}
                    </option>
                  ))}
                </Select>
              </label>
              <label className="flex flex-col gap-1">
                Classes
                <Input name="classes" type="number" min={-50} max={500} required defaultValue={12} className="w-24" />
              </label>
              <label className="flex min-w-40 flex-1 flex-col gap-1">
                Note (optional)
                <Input name="note" maxLength={200} placeholder="e.g. paid Nov fees" />
              </label>
              <SubmitButton>Add</SubmitButton>
            </form>
          </CardContent>
        </Card>
      )}
      <div className="mt-6">
        <MyCalendarCard userId={teacherId} result={searchParams.calendar} />
      </div>
    </div>
  );
}
