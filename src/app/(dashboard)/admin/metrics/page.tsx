import { notFound } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { growth, payingStudents, weekOf, weeklyMetrics, type Activity } from '@/lib/metrics';
import { CHECK_LESSON, learningGain } from '@/lib/fraction-check';
import { liveBatch } from '@/lib/workspace';

// Admin → Metrics: growth, engagement, learning and money, week by week (src/lib/metrics.ts), from
// rows the site already keeps. Weeks run Monday to Sunday in IST; the current week is still going.
const WEEKS = 8;
const DAY = 86_400_000;

export default async function MetricsPage() {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') notFound();
  const now = new Date();
  const since = new Date(weekOf(now).getTime() - (WEEKS - 1) * 7 * DAY);
  const paidSince = new Date(Math.min(since.getTime(), now.getTime() - 31 * DAY));

  // Any of these rows means the student learned with us that day. The AI class tables are additive
  // SQL, so a missing one counts as nothing rather than breaking the page.
  const [lessonUses, turns, attempts, sessions, messages, signups, classes, payments, checkRows] = await Promise.all([
    prisma.aiLessonUse.findMany({ where: { createdAt: { gte: since }, visitor: { startsWith: 'student:' } }, select: { visitor: true, createdAt: true } }),
    prisma.aiClassTurn.findMany({ where: { createdAt: { gte: since } }, select: { studentId: true, createdAt: true } }).catch(() => []),
    prisma.aiClassAttempt.findMany({ where: { startedAt: { gte: since } }, select: { studentId: true, startedAt: true, lessonId: true, attempts: true, solved: true } }).catch(() => []),
    prisma.aiClassSession.findMany({ where: { startedAt: { gte: since } }, select: { studentId: true, startedAt: true } }).catch(() => []),
    prisma.doubtMessage.findMany({ where: { createdAt: { gte: since } }, select: { studentId: true, senderId: true, createdAt: true } }),
    prisma.user.findMany({ where: { role: 'STUDENT', createdAt: { gte: since } }, select: { createdAt: true } }),
    prisma.class.findMany({ where: { scheduledAt: { gte: since, lte: now }, status: { in: ['SCHEDULED', 'COMPLETED'] }, batch: liveBatch() }, select: { scheduledAt: true } }),
    prisma.payment.findMany({ where: { status: 'PAID', updatedAt: { gte: paidSince } }, select: { studentId: true, amount: true, parentPaidAt: true, updatedAt: true } }),
    // The Fractions class's before-and-after checks, all time.
    prisma.aiClassAttempt
      .findMany({ where: { lessonId: { in: Object.values(CHECK_LESSON) } }, select: { studentId: true, lessonId: true, solved: true, startedAt: true } })
      .catch(() => []),
  ]);
  const gain = learningGain(checkRows.map((r) => ({ studentId: r.studentId, lessonId: r.lessonId, solved: r.solved, at: r.startedAt })));

  const activity: Activity[] = [
    ...lessonUses.map((u) => ({ studentId: u.visitor.slice('student:'.length), at: u.createdAt })),
    ...turns.map((t) => ({ studentId: t.studentId, at: t.createdAt })),
    ...attempts.map((a) => ({ studentId: a.studentId, at: a.startedAt })),
    ...sessions.map((s) => ({ studentId: s.studentId, at: s.startedAt })),
    ...messages.filter((m) => m.senderId === m.studentId).map((m) => ({ studentId: m.studentId, at: m.createdAt })),
  ];
  const paid = payments.map((p) => ({ studentId: p.studentId, amount: Number(p.amount), paidAt: p.parentPaidAt ?? p.updatedAt }));
  const weeks = weeklyMetrics({
    now,
    weeks: WEEKS,
    activity,
    signups: signups.map((u) => u.createdAt),
    liveClasses: classes.map((c) => c.scheduledAt),
    aiDoubts: [...lessonUses.map((u) => u.createdAt), ...turns.map((t) => t.createdAt)],
    gameRounds: attempts.filter((a) => a.lessonId === 'fraction-games').map((a) => ({ at: a.startedAt, firstTry: a.solved && a.attempts === 1 })),
    payments: paid,
  });
  const [last, current] = [weeks.at(-2)!, weeks.at(-1)!];
  const monthStart = new Date(now.getTime() - 30 * DAY);
  const revenue30 = paid.filter((p) => p.paidAt >= monthStart).reduce((n, p) => n + p.amount, 0);

  const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)}%`);
  const signed = (x: number | null) => (x === null ? 'new' : `${x >= 0 ? '+' : ''}${Math.round(x * 100)}% vs last week`);
  const rupees = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
  const week = (d: Date) => d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' });

  const headline = [
    { label: 'Active students this week', value: current.active, note: signed(growth(current.active, last.active)) },
    { label: 'Retention (came back)', value: pct(current.retained), note: `of last week's ${last.active} active` },
    { label: 'Paying students (30 days)', value: payingStudents(paid, now), note: `${rupees(revenue30)} in 30 days` },
    { label: 'Games right first try', value: pct(current.firstTry), note: `${current.gameRounds} rounds this week` },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Metrics" description="Growth, engagement, learning and fees, week by week (Monday to Sunday, IST). This week is still going." />

      <Card className="grid grid-cols-2 gap-px overflow-hidden bg-line lg:grid-cols-4">
        {headline.map((h) => (
          <div key={h.label} className="bg-surface px-5 py-4">
            <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-subtle">{h.label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{h.value}</p>
            <p className="mt-0.5 text-xs text-ink-subtle">{h.note}</p>
          </div>
        ))}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Learning gain: Fractions class</CardTitle>
          <CardDescription>
            The 5-question check before the class and the matching one after it (the same skills, different numbers), for students who
            took both. {gain.tookPre} {gain.tookPre === 1 ? 'student has' : 'students have'} taken the check before the class.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {gain.students ? (
            <p className="text-2xl font-semibold tabular-nums text-ink">
              {pct(gain.pre)} before → {pct(gain.post)} after
              <span className="ml-3 text-base font-medium text-success">
                {gain.post! >= gain.pre! ? '+' : ''}
                {Math.round((gain.post! - gain.pre!) * 100)} points, {gain.students} {gain.students === 1 ? 'student' : 'students'}
              </span>
            </p>
          ) : (
            <p className="text-sm text-ink-subtle">No student has taken both checks yet. They come at the start and end of the Fractions class.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Last {WEEKS} weeks</CardTitle>
          <CardDescription>
            Active: a student who asked an AI doubt, played a game round, joined an AI general class, or messaged their teacher. Retained:
            last week&apos;s active students who were active again.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <tr>
                {['Week of', 'Active', 'Retained', 'New students', 'Live classes', 'AI doubts', 'Game rounds', 'First try', 'Fees paid'].map((h) => (
                  <TableHead key={h}>{h}</TableHead>
                ))}
              </tr>
            </TableHeader>
            <TableBody>
              {[...weeks].reverse().map((w, i) => (
                <TableRow key={w.start.toISOString()}>
                  <TableCell className="font-medium text-ink">
                    {week(w.start)}
                    {i === 0 && <span className="ml-1 text-xs text-ink-subtle">(this week)</span>}
                  </TableCell>
                  <TableCell className="tabular-nums">{w.active}</TableCell>
                  <TableCell className="tabular-nums">{pct(w.retained)}</TableCell>
                  <TableCell className="tabular-nums">{w.newStudents}</TableCell>
                  <TableCell className="tabular-nums">{w.liveClasses}</TableCell>
                  <TableCell className="tabular-nums">{w.aiDoubts}</TableCell>
                  <TableCell className="tabular-nums">{w.gameRounds}</TableCell>
                  <TableCell className="tabular-nums">{pct(w.firstTry)}</TableCell>
                  <TableCell className="tabular-nums">{rupees(w.revenue)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
