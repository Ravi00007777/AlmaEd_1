import Link from 'next/link';
import { auth } from '@/lib/auth';
import { greeting } from '@/lib/greeting';
import { MyCalendarCard } from '@/components/my-calendar-card';
import { ClassRow } from '@/components/class-row';
import { NextClassCard } from '@/components/next-class-card';
import { timeZonesOf } from '@/lib/time-zone';
import { prisma } from '@/lib/prisma';
import { badges } from '@/lib/badges';
import { classEnded } from '@/lib/class-status';
import { formatIstDayLabel, formatIstTime } from '@/lib/ist';
import { rateClass } from './actions';
import { PushButton } from '@/components/push-button';
import { vapidKeys } from '@/lib/push';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { PageTabs, pickTab } from '@/components/ui/fold';
import { EmptyState } from '@/components/ui/empty-state';
import { BookOpenIcon, ChevronRightIcon } from '@/components/ui/icons';
import { ClassNotesCard } from '@/components/class-notes-card';
import { LeaderboardCard } from '@/components/leaderboard-card';
import { ProgressReportsCard } from '@/components/progress-reports-card';
import { StudentDetailsNudge } from '@/components/student-details-card';
import { OnboardingCard } from '@/components/onboarding-card';
import { AgreementCard } from '@/components/agreement-card';
import { siblingIds } from '@/lib/family';
import { navItems } from '@/lib/nav';
import { count, Workspace, type Task } from '@/components/workspace';
import { AreaStat } from '@/components/area-card';

// The home page shows one part at a time: classes first.
const TABS = [
  { id: 'classes', label: 'My classes' },
  { id: 'notes', label: 'Notes and reports' },
  { id: 'badges', label: 'Badges and points' },
  { id: 'calendar', label: 'Google Calendar' },
] as const;

export default async function StudentHomePage({ searchParams }: { searchParams: { calendar?: string; tab?: string } }) {
  const session = await auth();
  const studentId = session!.user.id;
  const tz = (await timeZonesOf([studentId])).get(studentId);

  const memberships = await prisma.batchStudent.findMany({
    where: { studentId, batch: { archivedAt: null } },
    include: {
      batch: {
        include: {
          teacher: true,
          classes: {
            where: { status: 'SCHEDULED', scheduledAt: { gte: new Date() } },
            orderBy: { scheduledAt: 'asc' },
            take: 3,
            include: { location: true },
          },
        },
      },
    },
  });

  // The latest class of the last 2 days that has ended and they haven't rated, to ask about.
  const now = new Date();
  const toRate = (
    await prisma.class.findMany({
      where: {
        batchId: { in: memberships.map((m) => m.batch.id) },
        scheduledAt: { gte: new Date(now.getTime() - 2 * 864e5), lte: now },
        status: { in: ['SCHEDULED', 'COMPLETED'] },
        feedback: { none: { studentId } },
      },
      include: { batch: { select: { name: true } } },
      orderBy: { scheduledAt: 'desc' },
    })
  ).find((cls) => classEnded(cls, now));

  // The numbers on top (like admin's area overviews), each linked to where it's dealt with.
  const batchIds = memberships.map((m) => m.batch.id);
  const [next7, marks, quizzesToTake] = await Promise.all([
    prisma.class.count({ where: { batchId: { in: batchIds }, status: 'SCHEDULED', scheduledAt: { gte: now, lt: new Date(now.getTime() + 7 * 864e5) } } }),
    prisma.attendance.findMany({ where: { studentId, class: { scheduledAt: { gte: new Date(now.getTime() - 30 * 864e5) } } }, select: { present: true } }),
    prisma.quiz.count({ where: { batchId: { in: batchIds }, attempts: { none: { studentId } } } }),
  ]);

  // Badges from what they've done. The AI class tables are additive SQL, so a missing one counts as nothing.
  const [classesRated, puzzlesSolved, rooms, doubtsAsked, attendance] = await Promise.all([
    prisma.classFeedback.count({ where: { studentId } }),
    prisma.aiClassAttempt.count({ where: { studentId, solved: true } }).catch(() => 0),
    prisma.aiClassAttempt
      .findMany({ where: { studentId, lessonId: 'big-day', questionId: { endsWith: '-done' } }, distinct: ['questionId'], select: { questionId: true } })
      .catch(() => []),
    prisma.aiLessonUse.count({ where: { visitor: `student:${studentId}` } }),
    prisma.attendance.findMany({ where: { studentId }, select: { present: true, class: { select: { batchId: true } } } }),
  ]);
  const classesAttended = attendance.filter((a) => a.present).length;
  const myBadges = badges({ classesRated, puzzlesSolved, bigDayRooms: rooms.length, doubtsAsked, classesAttended });
  const attendanceIn = (batchId: string) => {
    const marked = attendance.filter((a) => a.class.batchId === batchId);
    return marked.length ? `Attended ${marked.filter((a) => a.present).length} of ${marked.length} classes` : null;
  };

  // Brothers and sisters at AlmaEd, linked by admin: their classes and fees are on the Family page.
  const siblings = await prisma.user.findMany({ where: { id: { in: await siblingIds(studentId) }, isActive: true }, select: { name: true }, orderBy: { name: 'asc' } });

  // What's waiting for the student: fees to pay. (A teacher's request to move a class goes to admin.)
  const feesDue = await prisma.payment.count({ where: { studentId, status: 'PENDING' } });
  const tasks = [
    feesDue &&{ href: '/student/payments', label: count(feesDue, 'fee') + ' to pay', hint: 'Pay by UPI on the Fees page' },
  ].filter((t): t is Task => !!t);

  // The soonest class across all batches, shown on top so joining is one tap.
  const next = memberships
    .flatMap(({ batch }) => batch.classes.slice(0, 1).map((cls) => ({ cls, batch })))
    .sort((a, b) => a.cls.scheduledAt.getTime() - b.cls.scheduledAt.getTime())[0];

  // Coming back from connecting Google Calendar lands on its tab.
  const tab = pickTab(TABS, searchParams.tab, searchParams.calendar ? 'calendar' : 'classes');
  return (
    <div>
      <PageHeader title={greeting(session?.user.name)} description="Your batches and upcoming classes. Times are in IST." />
      <div className="mb-4">
        <PushButton publicKey={(await vapidKeys()).publicKey} />
      </div>
      <Workspace tiles={navItems('STUDENT', ['/student/reschedule', '/student/ai-class', '/student/quizzes', '/student/courses', '/student/payments', '/student/profile'])} tasks={tasks} />
      {memberships.length > 0 && (
        <div className="my-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <AreaStat label="Classes, next 7 days" value={next7} href="/student#classes" />
          <AreaStat label="Attended, last 30 days" value={marks.length ? `${marks.filter((m) => m.present).length}/${marks.length}` : '—'} href="/student/history" />
          <AreaStat label="Quizzes to take" value={quizzesToTake} href="/student/quizzes" />
          <AreaStat label="Fees due" value={feesDue} href="/student/payments" />
        </div>
      )}
      <StudentDetailsNudge studentId={studentId} />
      <OnboardingCard userId={studentId} role="STUDENT" />
      <AgreementCard userId={studentId} />
      {siblings.length > 0 && (
        <Link href="/student/family" className="mb-4 flex items-center justify-between gap-3 rounded-md border border-line bg-surface px-4 py-3 text-sm transition-colors hover:border-primary-500">
          <span className="text-ink">
            {siblings.map((s) => s.name.split(' ')[0]).join(', ')}’s classes and fees
          </span>
          <span className="flex flex-none items-center gap-1 font-medium text-primary-600">
            Family
            <ChevronRightIcon className="h-4 w-4" />
          </span>
        </Link>
      )}
      {toRate && (
        <Card className="mb-4">
          <CardContent>
            {/* One tap on a star saves it; the comment box is optional. */}
            <form action={rateClass} className="flex flex-col gap-2">
              <input type="hidden" name="classId" value={toRate.id} />
              <p className="text-sm font-semibold text-ink">How was your class?</p>
              <p className="text-xs text-ink-subtle">
                {toRate.batch.name} · {formatIstDayLabel(toRate.scheduledAt)}, {formatIstTime(toRate.scheduledAt)}
                {toRate.topic && ` · ${toRate.topic}`}
              </p>
              <input
                name="comment"
                maxLength={500}
                placeholder="Anything to tell us? (optional)"
                aria-label="Comment"
                className="h-9 rounded border border-line px-2 text-sm text-ink focus:border-primary-500 focus:outline-none placeholder:text-ink-subtle"
              />
              {/* Reversed in the markup so hovering a star lights it and the ones before it (peer-hover). */}
              <div className="flex flex-row-reverse justify-end gap-1">
                {[5, 4, 3, 2, 1].map((n) => (
                  <button
                    key={n}
                    type="submit"
                    name="stars"
                    value={n}
                    aria-label={`${n} star${n > 1 ? 's' : ''}`}
                    className="peer text-3xl leading-none text-line-strong transition-colors hover:text-warning peer-hover:text-warning"
                  >
                    ★
                  </button>
                ))}
              </div>
            </form>
          </CardContent>
        </Card>
      )}
      <div className="mb-4">
        <PageTabs tabs={TABS} current={tab} href={(id) => `/student?tab=${id}`} />
      </div>
      {tab === 'classes' && (
        <>
          {memberships.length === 0 ? (
            <Card>
              <div className="p-5">
                <EmptyState
                  icon={<BookOpenIcon className="h-8 w-8" />}
                  title="No batch assigned yet"
                  description="Your admin will add you to a batch soon."
                />
              </div>
            </Card>
          ) : (
            <div id="classes" className="flex scroll-mt-20 flex-col gap-4">
              {next && (
                <NextClassCard
                  scheduledAt={next.cls.scheduledAt}
                  meetLink={next.cls.meetLink ?? next.batch.meetLink}
                  detail={`${next.batch.name} with ${next.batch.teacher.name}${next.cls.topic ? ` · ${next.cls.topic}` : ''}`}
                  tz={tz}
                />
              )}
              {memberships.map(({ batch }) => (
                <Card key={batch.id}>
                  <CardContent className="flex flex-col gap-3">
                    <Link href={`/student/batches/${batch.id}`} className="group flex items-center justify-between gap-3">
                      <span>
                        <span className="block text-base font-semibold tracking-tight text-ink transition-colors group-hover:text-primary-600">
                          {batch.name}
                        </span>
                        <span className="text-sm text-ink-subtle">
                          with {batch.teacher.name}
                          {attendanceIn(batch.id) && ` · ${attendanceIn(batch.id)}`}
                        </span>
                      </span>
                      <span className="flex flex-none items-center gap-1 text-sm font-medium text-primary-600">
                        Assignments & doubts
                        <ChevronRightIcon className="h-4 w-4" />
                      </span>
                    </Link>
                    {batch.classes.length === 0 ? (
                      <p className="rounded-md border border-dashed border-line bg-canvas px-3 py-3 text-center text-sm text-ink-subtle">No upcoming classes scheduled.</p>
                    ) : (
                      <ul className="-mb-2 flex flex-col divide-y divide-line border-t border-line">
                        {batch.classes.map((cls) => (
                          <ClassRow key={cls.id} cls={cls} batchMeetLink={batch.meetLink} place={cls.location?.address} tz={tz} />
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
      {tab === 'notes' && (
        <>
          <p className="text-sm text-ink-subtle">What your teachers wrote after each class, and your progress reports.</p>
          {memberships.length > 0 && <ClassNotesCard batchIds={memberships.map((m) => m.batch.id)} />}
          <ProgressReportsCard studentId={studentId} />
        </>
      )}
      {tab === 'badges' && (
        <>
          {memberships.length > 0 && <LeaderboardCard studentId={studentId} batchIds={memberships.map((m) => m.batch.id)} />}
          <Card className="mt-4">
            <CardContent className="flex flex-col gap-3">
              <p className="text-sm font-semibold text-ink">
                My badges <span className="font-normal text-ink-subtle">({myBadges.filter((b) => b.earned).length} of {myBadges.length})</span>
              </p>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {myBadges.map((b) => (
                  <li
                    key={b.id}
                    title={b.hint}
                    className={`flex flex-col items-center gap-1 rounded-md border border-line p-3 text-center ${b.earned ? 'bg-canvas' : 'opacity-40 grayscale'}`}
                  >
                    <span className="text-2xl" aria-hidden>{b.emoji}</span>
                    <span className="text-xs font-medium text-ink">{b.name}</span>
                    <span className="text-[11px] text-ink-subtle">{b.earned ? 'Earned' : b.hint}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </>
      )}
      {tab === 'calendar' && (
        <div>
          <MyCalendarCard userId={studentId} result={searchParams.calendar} />
        </div>
      )}
    </div>
  );
}
