import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requireParent } from '@/lib/parent-session';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { buttonVariants } from '@/components/ui/button';
import { CalendarIcon, UsersIcon } from '@/components/ui/icons';
import { formatIstDay, formatIstDayLabel, formatIstTime } from '@/lib/ist';
import { planById, planLabel } from '@/config/pricing';
import { signOutParent } from './actions';
import { ScoreTrend } from '@/components/score-trend';
import { ReferralShare } from './referral-card';
import { REFERRAL_REWARD, makeReferralCode } from '@/lib/referral';

// The parent's home: one child at a time (siblings switch with the tabs). Mentors show by first name
// only: families and mentors don't contact each other directly.
export default async function ParentHome({ searchParams }: { searchParams: { child?: string } }) {
  const parent = await requireParent();
  // The parent's referral code, made on their first visit (retrying on the rare clash).
  let referralCode = parent.referralCode;
  for (let i = 0; !referralCode && i < 5; i++) {
    const code = makeReferralCode(parent.name);
    referralCode = await prisma.parent
      .update({ where: { id: parent.id }, data: { referralCode: code } })
      .then(() => code)
      .catch(() => null);
  }
  const referred = referralCode ? await prisma.lead.findMany({ where: { referralCode }, select: { status: true } }) : [];
  const site = process.env.NEXTAUTH_URL ?? 'https://alma-ed-1.vercel.app';
  const referralCard = referralCode && (
    <Card>
      <CardHeader>
        <CardTitle>Invite a family</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        <p>
          Your code: <span className="font-mono font-semibold tracking-wider">{referralCode}</span>
        </p>
        <ReferralShare link={`${site}/book?ref=${referralCode}`} />
        <p className="text-ink-muted">
          {referred.length} famil{referred.length === 1 ? 'y' : 'ies'} booked a demo with your code
          {referred.length > 0 && `, ${referred.filter((r) => r.status === 'ENROLLED').length} joined`}.
        </p>
        <p className="text-ink-muted">Reward: {REFERRAL_REWARD ?? 'to be announced soon.'}</p>
      </CardContent>
    </Card>
  );
  const children = await prisma.user.findMany({ where: { id: { in: parent.childIds } }, select: { id: true, name: true }, orderBy: { name: 'asc' } });
  const child = children.find((c) => c.id === searchParams.child) ?? children[0];

  const signOut = (
    <form action={signOutParent}>
      <button type="submit" className="text-sm text-ink-subtle hover:text-ink">
        Sign out
      </button>
    </form>
  );
  if (!child) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex justify-between">
          <h1 className="text-xl font-semibold">Hello, {parent.name.split(/\s+/)[0]}</h1>
          {signOut}
        </div>
        <EmptyState icon={<UsersIcon className="h-8 w-8" />} title="No child linked yet" description="AlmaED will link your child's account to yours soon." />
        {referralCard}
      </div>
    );
  }

  const now = new Date();
  const [memberships, attendance, enrollments, scores] = await Promise.all([
    prisma.batchStudent.findMany({
      where: { studentId: child.id, batch: { archivedAt: null } },
      select: {
        batch: {
          select: {
            id: true,
            name: true,
            teacher: { select: { name: true } },
            classes: { where: { status: 'SCHEDULED', scheduledAt: { gte: now } }, orderBy: { scheduledAt: 'asc' }, take: 3, select: { id: true, scheduledAt: true, topic: true } },
          },
        },
      },
    }),
    prisma.attendance.findMany({ where: { studentId: child.id }, select: { present: true } }),
    prisma.enrollment.findMany({ where: { studentId: child.id }, orderBy: { endsAt: 'desc' } }),
    prisma.testScore.findMany({ where: { studentId: child.id }, orderBy: { takenOn: 'asc' } }),
  ]);
  // The mentor's notes on the child's recent classes (newest first).
  const recentClasses = await prisma.class.findMany({
    where: { batchId: { in: memberships.map((m) => m.batch.id) }, scheduledAt: { lte: now }, status: { in: ['SCHEDULED', 'COMPLETED'] } },
    orderBy: { scheduledAt: 'desc' },
    take: 20,
    select: { id: true, scheduledAt: true },
  });
  const logs = await prisma.sessionLog.findMany({ where: { classId: { in: recentClasses.map((c) => c.id) } } });
  const notes = recentClasses.flatMap((c) => logs.filter((l) => l.classId === c.id).map((l) => ({ ...l, at: c.scheduledAt }))).slice(0, 6);
  const pct = (s: { score: number; maxScore: number }) => Math.round((s.score / s.maxScore) * 100);
  const subjects = [...new Set(scores.map((s) => s.subject))];
  // Topic mastery: the average of the tests on each topic.
  const topics = [...new Set(scores.flatMap((s) => (s.topic ? [s.topic] : [])))]
    .map((topic) => {
      const on = scores.filter((s) => s.topic === topic);
      return { topic, percent: Math.round(on.reduce((sum, s) => sum + pct(s), 0) / on.length), tests: on.length };
    })
    .sort((a, b) => b.percent - a.percent);
  const upcoming = memberships
    .flatMap((m) => m.batch.classes.map((c) => ({ ...c, batch: m.batch.name })))
    .sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime())
    .slice(0, 5);
  const current = enrollments.find((e) => e.endsAt > now);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Hello, {parent.name.split(/\s+/)[0]}</h1>
        {signOut}
      </div>
      <nav aria-label="Requests" className="flex flex-wrap gap-2">
        <Link href="/parent/requests?type=RESCHEDULE" className={buttonVariants({ size: 'sm', variant: 'secondary' })}>
          Reschedule a class
        </Link>
        <Link href="/parent/requests?type=LEAVE" className={buttonVariants({ size: 'sm', variant: 'secondary' })}>
          Ask for leave
        </Link>
        <Link href="/parent/requests?type=TICKET" className={buttonVariants({ size: 'sm', variant: 'secondary' })}>
          Ask a question
        </Link>
        <Link href="/parent/requests?type=MENTOR_CHANGE" className={buttonVariants({ size: 'sm', variant: 'secondary' })}>
          Change mentor
        </Link>
      </nav>
      {children.length > 1 && (
        <nav aria-label="Children" className="flex flex-wrap gap-2">
          {children.map((c) => (
            <Link key={c.id} href={`/parent?child=${c.id}`} className={buttonVariants({ size: 'sm', variant: c.id === child.id ? 'primary' : 'secondary' })}>
              {c.name.split(/\s+/)[0]}
            </Link>
          ))}
        </nav>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent>
            <p className="text-xs text-ink-subtle">Classes left</p>
            <p className="text-2xl font-bold">{current ? `${current.classesRemaining} of ${current.classesPurchased}` : '—'}</p>
            <p className="text-xs text-ink-muted">
              {current ? `${planById(current.planId) ? planLabel(planById(current.planId)!) : current.planId} · until ${formatIstDay(current.endsAt)}` : 'No active plan'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-xs text-ink-subtle">Attendance</p>
            <p className="text-2xl font-bold">{attendance.length ? `${attendance.filter((a) => a.present).length} of ${attendance.length}` : '—'}</p>
            <p className="text-xs text-ink-muted">classes attended (as marked by the mentor)</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-xs text-ink-subtle">Mentor</p>
            <p className="text-2xl font-bold">{[...new Set(memberships.map((m) => m.batch.teacher.name.split(/\s+/)[0]))].join(', ') || '—'}</p>
            <p className="text-xs text-ink-muted">{memberships.map((m) => m.batch.name).join(', ')}</p>
          </CardContent>
        </Card>
      </div>
      {scores.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Weekly test scores</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6 sm:grid-cols-2">
            {subjects.map((subject) => (
              <ScoreTrend
                key={subject}
                title={subject}
                points={scores.filter((s) => s.subject === subject).map((s) => ({ at: s.takenOn, percent: pct(s), label: `${s.score}/${s.maxScore}${s.topic ? ` · ${s.topic}` : ''}` }))}
              />
            ))}
          </CardContent>
        </Card>
      )}
      {topics.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Topic mastery</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-3">
              {topics.map((t) => (
                <li key={t.topic}>
                  <div className="flex justify-between text-sm">
                    <span>{t.topic}</span>
                    <span className="tabular-nums text-ink-muted">
                      {t.percent}% · {t.tests} test{t.tests === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-line">
                    <div className="h-full rounded-full bg-primary-600" style={{ width: `${t.percent}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
      {notes.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>From the mentor</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col divide-y divide-line">
              {notes.map((n) => (
                <li key={n.classId} className="py-2 text-sm">
                  <p className="text-xs text-ink-subtle">{formatIstDayLabel(n.at)}</p>
                  <p className="font-medium">{n.topics}</p>
                  {n.notes && <p className="whitespace-pre-wrap text-ink-muted">{n.notes}</p>}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
      {referralCard}
      <Card>
        <CardHeader>
          <CardTitle>{child.name.split(/\s+/)[0]}&rsquo;s upcoming classes</CardTitle>
        </CardHeader>
        <CardContent>
          {upcoming.length === 0 ? (
            <EmptyState icon={<CalendarIcon className="h-8 w-8" />} title="No upcoming classes" />
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {upcoming.map((c) => (
                <li key={c.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                  <span className="font-medium">
                    {formatIstDayLabel(c.scheduledAt)}, {formatIstTime(c.scheduledAt)} IST
                  </span>
                  <span className="text-ink-muted">
                    {c.batch}
                    {c.topic && ` · ${c.topic}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
