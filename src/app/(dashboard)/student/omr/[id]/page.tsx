import Link from 'next/link';
import { notFound } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { scoreOmr, type KeyItem } from '@/lib/omr';
import { startOmrTest } from '@/lib/omr-actions';
import { OmrSheet } from '@/components/omr-sheet';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';

// An OMR test: start it (the timer begins), fill the sheet beside the paper, then see marks and the key.
export default async function StudentOmrPage({ params }: { params: { id: string } }) {
  const session = await auth();
  const studentId = session!.user.id;
  const memberships = await prisma.batchStudent.findMany({ where: { studentId, batch: { archivedAt: null } }, select: { batchId: true } });
  const test = await prisma.omrTest.findFirst({
    where: { id: params.id, batchId: { in: memberships.map((m) => m.batchId) } },
    include: { attempts: { where: { studentId } } },
  });
  if (!test) notFound();
  const key = test.key as unknown as KeyItem[];
  const attempt = test.attempts[0];
  const info = `${key.length} questions · ${test.minutes} minutes · +${test.plus} right, −${test.minus} wrong (numbers never lose marks)`;
  const paper = (
    <a href={test.paperUrl} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'self-start' })}>
      Open question paper
    </a>
  );

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <Link href="/student/quizzes" className="text-sm font-medium text-ink-subtle hover:text-ink">
        ← Quizzes
      </Link>
      <PageHeader title={test.title} description={info} />
      {!attempt ? (
        <Card>
          <CardContent className="flex flex-col gap-3 pt-5 text-sm">
            <p className="text-ink">The timer starts when you press Start and keeps running if you close the page. It hands in your sheet when time is up. You get one try.</p>
            <form action={startOmrTest}>
              <input type="hidden" name="testId" value={test.id} />
              <button type="submit" className={buttonVariants()}>
                Start test
              </button>
            </form>
          </CardContent>
        </Card>
      ) : !attempt.submittedAt ? (
        <>
          {paper}
          <OmrSheet testId={test.id} kinds={key.map((k) => k.kind)} endsAt={attempt.startedAt.getTime() + test.minutes * 60_000} />
        </>
      ) : (
        <Card>
          <CardContent className="flex flex-col gap-3 pt-5">
            <p className="text-2xl font-semibold tabular-nums text-ink">
              {attempt.score} <span className="text-base font-normal text-ink-subtle">/ {attempt.total}</span>
            </p>
            {attempt.late && <p className="text-xs text-warning">Handed in after the time was up. Your teacher can see this.</p>}
            {paper}
            <ol className="flex flex-col divide-y divide-line text-sm">
              {(() => {
                const answers = (attempt.answers as string[] | null) ?? [];
                const { right } = scoreOmr(key, answers, test.plus, test.minus);
                return key.map((k, i) => (
                  <li key={i} className="flex items-center gap-3 py-1.5">
                    <span className="w-8 tabular-nums text-ink-subtle">{i + 1}</span>
                    <span className="w-16 tabular-nums text-ink">{answers[i] || '—'}</span>
                    <span className={right[i] === null ? 'text-ink-subtle' : right[i] ? 'text-success' : 'text-danger'}>
                      {right[i] === null ? 'blank' : right[i] ? '✓' : '✗'}
                    </span>
                    {!right[i] && <span className="text-xs text-ink-muted">Answer: {k.answer}</span>}
                  </li>
                ));
              })()}
            </ol>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
