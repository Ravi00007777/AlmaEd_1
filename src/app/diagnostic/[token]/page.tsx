import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Logo } from '@/components/ui/logo';
import { buttonVariants } from '@/components/ui/button';
import { prisma } from '@/lib/prisma';
import { TEST_MINUTES, report, type SkillScores } from '@/lib/diagnostic';
import { DiagnosticTest, ShareButton, UnlockForm } from './client';

// One attempt, by its secret token: the test, then the unlock form, then the report (the link
// parents share). Never indexed.
export const metadata: Metadata = { title: 'Diagnostic report', robots: { index: false } };

export default async function AttemptPage({ params }: { params: { token: string } }) {
  const attempt = await prisma.diagnosticAttempt.findUnique({ where: { token: params.token } });
  if (!attempt) notFound();
  const gradeLabel = attempt.grade === 'college' ? 'College' : `Class ${attempt.grade}`;

  let body: React.ReactNode;
  if (!attempt.submittedAt) {
    // Questions without their answers: marking happens on the server.
    const qs = await prisma.diagnosticQuestion.findMany({ where: { id: { in: attempt.questionIds } }, select: { id: true, prompt: true, options: true } });
    const ordered = attempt.questionIds.flatMap((id) => qs.filter((q) => q.id === id));
    body = <DiagnosticTest token={attempt.token} questions={ordered} deadline={attempt.createdAt.getTime() + TEST_MINUTES * 60e3} />;
  } else if (!attempt.leadId) {
    body = (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-bold tracking-tight">Done! Your child&rsquo;s report is ready</h1>
        <p className="text-ink-muted">Tell us who you are to see it: overall score, the four skills, strengths, gaps and a suggested plan.</p>
        <UnlockForm token={attempt.token} />
      </div>
    );
  } else {
    const r = report(attempt.skillScores as SkillScores);
    const total = attempt.questionIds.length;
    const percent = total ? Math.round(((attempt.score ?? 0) / total) * 100) : 0;
    body = (
      <div className="flex flex-col gap-6">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-primary-600">
            {attempt.subject} · {gradeLabel}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Diagnostic report</h1>
        </div>
        <div className="rounded-xl border border-line bg-surface p-5">
          <p className="text-sm text-ink-muted">Overall</p>
          <p className="text-4xl font-bold text-primary-600">
            {attempt.score}/{total} <span className="text-xl font-semibold text-ink-muted">({percent}%)</span>
          </p>
        </div>
        <ul className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5">
          {r.skills.map((s) => (
            <li key={s.skill}>
              <div className="flex justify-between text-sm">
                <span className="font-medium">{s.label}</span>
                <span className="tabular-nums text-ink-muted">{s.percent}%</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-line">
                <div className={`h-full rounded-full ${s.percent >= 70 ? 'bg-success' : s.percent < 50 ? 'bg-warning' : 'bg-primary-500'}`} style={{ width: `${s.percent}%` }} />
              </div>
            </li>
          ))}
        </ul>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-surface p-5">
            <h2 className="font-semibold">Strengths</h2>
            <p className="mt-1 text-sm text-ink-muted">{r.strengths.length ? r.strengths.map((s) => r.skills.find((x) => x.skill === s)!.label).join(', ') : 'Still building: see the plan.'}</p>
          </div>
          <div className="rounded-xl border border-line bg-surface p-5">
            <h2 className="font-semibold">Gaps</h2>
            <p className="mt-1 text-sm text-ink-muted">{r.gaps.length ? r.gaps.map((s) => r.skills.find((x) => x.skill === s)!.label).join(', ') : 'No big gaps in this test.'}</p>
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-5">
          <h2 className="font-semibold">Suggested plan</h2>
          <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-sm text-ink-muted">
            {r.plan.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ink-subtle">A short test is a starting point, not a verdict: a mentor confirms it in the free demo.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href={`/book?grade=${attempt.grade}`} className={buttonVariants({ size: 'lg' })}>
            Book a FREE Demo
          </Link>
          <ShareButton />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-xl items-center px-4">
          <Link href="/" aria-label="AlmaEd home">
            <Logo className="text-lg" />
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-xl px-4 py-8">{body}</main>
    </div>
  );
}
