import Link from 'next/link';
import { notFound } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { aiClassesEnabled } from '@/lib/ai-classes/flag';
import { insights, weekStart } from '@/lib/ai-classes/insights';
import { CLASSES } from '@/lib/ai-classes/lesson';
import { MASTERED, SECURE } from '@/lib/ai-classes/mastery';
import { BANKS } from '@/lib/ai-classes/questions';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { approveSummary, createCohort, decideSeat, draftSummaries, toggleCohort } from './actions';

// AI general classes, admin: founding cohorts and seat requests, mentor insights per student (or one
// cohort with ?cohort=<id>), flagged doubts, weekly parent summaries, and content awaiting review.
const LESSON = 'class5-fractions';
const pct = (x: number) => `${Math.round(x * 100)}%`;
const cell = (p: number | undefined) => (p === undefined ? 'bg-surface-muted text-ink-subtle' : p >= MASTERED ? 'bg-success-soft text-success' : p >= SECURE ? 'bg-info-soft text-info' : 'bg-warning-soft text-warning');

export default async function AiClassesAdminPage({ searchParams }: { searchParams: { cohort?: string } }) {
  const session = await auth();
  if (session?.user.role !== 'ADMIN' || !aiClassesEnabled()) notFound();
  const bank = BANKS[LESSON]!;
  const lesson = CLASSES.find((c) => c.id === LESSON)!.lesson;

  const [cohorts, seats, members] = await Promise.all([
    prisma.aiClassCohort.findMany({ orderBy: { createdAt: 'asc' }, include: { _count: { select: { members: true } } } }),
    prisma.aiClassSeatRequest.findMany({ where: { status: 'pending' }, orderBy: { createdAt: 'asc' } }),
    prisma.aiClassCohortMember.findMany({ where: searchParams.cohort ? { cohortId: searchParams.cohort } : {}, select: { studentId: true } }),
  ]);
  const ids = [...new Set(members.map((m) => m.studentId))];
  const since = weekStart();
  const [users, attempts, sessions, turns, mastery, flagged, summaries] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: [...ids, ...seats.map((s) => s.studentId)] } }, select: { id: true, name: true, email: true } }),
    prisma.aiClassAttempt.findMany({ where: { studentId: { in: ids } } }),
    prisma.aiClassSession.findMany({ where: { studentId: { in: ids } }, select: { studentId: true, startedAt: true, endedAt: true } }),
    prisma.aiClassTurn.findMany({ where: { studentId: { in: ids } }, select: { studentId: true, flagged: true } }),
    prisma.aiClassMastery.findMany({ where: { studentId: { in: ids }, lessonId: LESSON } }),
    prisma.aiClassTurn.findMany({ where: { flagged: true, ...(searchParams.cohort ? { studentId: { in: ids } } : {}) }, orderBy: { createdAt: 'desc' }, take: 30 }),
    prisma.aiClassSummary.findMany({ where: { weekStart: since, studentId: { in: ids } }, orderBy: { createdAt: 'asc' } }),
  ]);
  const name = (id: string) => users.find((u) => u.id === id)?.name ?? 'Unknown student';
  const masteryOf = (id: string) => Object.fromEntries(mastery.filter((m) => m.studentId === id).map((m) => [m.conceptId, m.p]));
  const draftBeats = lesson.beats.filter((b) => b.reviewStatus === 'draft').length;
  const draftQuestions = bank.questions.filter((q) => q.reviewStatus === 'draft');

  return (
    <div className="space-y-6">
      <PageHeader title="AI general classes" description="Founding cohorts, mentor insights and parent summaries. Nothing here is sent to parents automatically." />

      <Card>
        <CardHeader>
          <CardTitle>Cohorts</CardTitle>
          <CardDescription>Only students in an enabled cohort can open the classes (after a parent consents).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/ai-classes" className={`rounded-md border px-3 py-1.5 text-sm ${!searchParams.cohort ? 'border-ink text-ink' : 'border-line text-ink-muted'}`}>
              All cohorts
            </Link>
            {cohorts.map((c) => (
              <span key={c.id} className="inline-flex items-center gap-2 rounded-md border border-line px-3 py-1.5 text-sm">
                <Link href={`/admin/ai-classes?cohort=${c.id}`} className={searchParams.cohort === c.id ? 'font-semibold text-ink' : 'text-ink-muted'}>
                  {c.name} ({c._count.members})
                </Link>
                <form action={toggleCohort}>
                  <input type="hidden" name="id" value={c.id} />
                  <button>
                    <Badge variant={c.enabled ? 'success' : 'neutral'}>{c.enabled ? 'Enabled' : 'Disabled'}</Badge>
                  </button>
                </form>
              </span>
            ))}
          </div>
          <form action={createCohort} className="flex gap-2">
            <input name="name" required maxLength={80} placeholder="New cohort name" className="rounded-md border border-line px-3 py-1.5 text-sm" />
            <button className="rounded-md border border-line px-3 py-1.5 text-sm font-medium">Add cohort</button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Seat requests ({seats.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {seats.length === 0 ? (
            <p className="text-sm text-ink-subtle">No pending requests.</p>
          ) : (
            <ul className="divide-y divide-line">
              {seats.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
                  <span>
                    <span className="font-medium text-ink">{name(s.studentId)}</span>
                    {s.note && <span className="text-ink-muted"> · {s.note}</span>}
                  </span>
                  <form action={decideSeat} className="flex gap-2">
                    <input type="hidden" name="id" value={s.id} />
                    <select name="cohortId" className="rounded-md border border-line px-2 py-1">
                      {cohorts.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <button name="decision" value="approve" disabled={!cohorts.length} className="rounded-md border border-line px-3 py-1 font-medium disabled:opacity-40">
                      Approve
                    </button>
                    <button name="decision" value="decline" className="rounded-md px-3 py-1 text-ink-muted">
                      Decline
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
          <CardTitle>Mentor insights</CardTitle>
          <CardDescription>
            Mastery per concept (green mastered, blue secure, amber still building, grey not tried). Hint dependence: share of finished questions that needed a hint or the solution.
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {ids.length === 0 ? (
            <p className="text-sm text-ink-subtle">No students in {searchParams.cohort ? 'this cohort' : 'any cohort'} yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  {bank.concepts.map((c) => (
                    <TableHead key={c.id} title={c.title} className="max-w-[5rem] truncate">
                      {c.title}
                    </TableHead>
                  ))}
                  <TableHead>Practised</TableHead>
                  <TableHead>Hints</TableHead>
                  <TableHead>Top slip</TableHead>
                  <TableHead>Minutes</TableHead>
                  <TableHead>Doubts</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ids.map((id) => {
                  const m = masteryOf(id);
                  const i = insights(id, attempts, sessions, turns);
                  return (
                    <TableRow key={id}>
                      <TableCell className="font-medium">{name(id)}</TableCell>
                      {bank.concepts.map((c) => (
                        <TableCell key={c.id}>
                          <span className={`inline-block min-w-[3rem] rounded-sm px-1.5 py-0.5 text-center text-xs ${cell(m[c.id])}`}>{m[c.id] === undefined ? '–' : pct(m[c.id]!)}</span>
                        </TableCell>
                      ))}
                      <TableCell>
                        {i.solved}/{i.practised}
                      </TableCell>
                      <TableCell>{i.practised ? pct(i.hintDependence) : '–'}</TableCell>
                      <TableCell>{i.misconceptions[0] ? `${i.misconceptions[0][0]} ×${i.misconceptions[0][1]}` : '–'}</TableCell>
                      <TableCell>{i.minutes}</TableCell>
                      <TableCell>
                        {i.doubts}
                        {i.flagged > 0 && (
                          <Badge variant="warning" className="ml-1">
                            {i.flagged} flagged
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Flagged doubts</CardTitle>
          <CardDescription>Redirected (off-topic, unsafe, personal) or answers that failed a maths or safety check.</CardDescription>
        </CardHeader>
        <CardContent>
          {flagged.length === 0 ? (
            <p className="text-sm text-ink-subtle">Nothing flagged.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {flagged.map((t) => (
                <li key={t.id} className="space-y-1 py-2">
                  <p>
                    <span className="font-medium text-ink">{name(t.studentId)}</span> <Badge variant="warning">{t.reason ?? 'flagged'}</Badge> <span className="text-ink-subtle">{t.beatId} · {t.createdAt.toISOString().slice(0, 16).replace('T', ' ')} UTC</span>
                  </p>
                  <p className="text-ink">Q: {t.question}</p>
                  <p className="text-ink-muted">A: {t.answer || '(no answer)'}</p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Weekly parent summaries</CardTitle>
          <CardDescription>Drafted from this week&apos;s numbers only (no doubt text). Edit and approve; then share it with the parent yourself.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form action={draftSummaries}>
            <button className="rounded-md border border-line px-3 py-1.5 text-sm font-medium">Draft this week&apos;s summaries</button>
          </form>
          {summaries.map((s) => (
            <form key={s.id} action={approveSummary} className="space-y-2">
              <input type="hidden" name="id" value={s.id} />
              <p className="text-sm font-medium text-ink">
                {name(s.studentId)} <Badge variant={s.status === 'approved' ? 'success' : 'neutral'}>{s.status}</Badge>
              </p>
              <textarea name="text" defaultValue={s.text} rows={3} maxLength={2000} className="w-full rounded-md border border-line p-2 text-sm" />
              <button className="rounded-md border border-line px-3 py-1.5 text-sm font-medium">{s.status === 'approved' ? 'Save' : 'Approve'}</button>
            </form>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Content review</CardTitle>
          <CardDescription>
            Lesson beats and practice questions written by AI. <Badge variant="warning">Needs teacher review</Badge> until a teacher checks them and sets reviewStatus to approved in content/{LESSON}.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>
            Beats awaiting review: <span className="font-medium">{draftBeats}</span> of {lesson.beats.length}. Questions awaiting review: <span className="font-medium">{draftQuestions.length}</span> of {bank.questions.length}.
          </p>
          <details>
            <summary className="cursor-pointer text-ink-muted">Show questions</summary>
            <ul className="mt-2 space-y-1">
              {draftQuestions.map((q) => (
                <li key={q.id}>
                  <span className="font-mono text-xs text-ink-subtle">{q.id}</span> {q.prompt} <span className="text-ink-muted">→ {q.answer}</span>
                </li>
              ))}
            </ul>
          </details>
        </CardContent>
      </Card>
    </div>
  );
}
