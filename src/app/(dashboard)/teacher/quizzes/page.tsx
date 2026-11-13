import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatIstDay } from '@/lib/ist';
import type { Question } from '@/lib/quiz';
import { createQuiz, deleteQuiz } from '@/lib/quiz-actions';
import { PageHeader } from '@/components/ui/page-header';
import { AiQuizDraft } from '@/components/ai-quiz-draft';
import { teacherRestrictions } from '@/lib/teacher-restrictions';
import { OmrTeacher } from '@/components/omr-teacher';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select, SubmitButton } from '@/components/form';
import { buttonVariants } from '@/components/ui/button';

const EXAMPLE = 'Q: What is 1/2 + 1/4?\n- 1/4\n* 3/4\n- 2/6\n\nQ: Which is bigger?\n* 2/3\n- 3/5';

// The teacher posts quizzes to their batches and sees each student's score.
export default async function TeacherQuizzesPage({ searchParams }: { searchParams: { msg?: string } }) {
  const session = await auth();
  const teacherId = session!.user.id;
  const [batches, quizzes, { quizzes: locked }] = await Promise.all([
    prisma.batch.findMany({ where: { teacherId, archivedAt: null }, select: { id: true, name: true, students: { select: { student: { select: { id: true, name: true } } } } }, orderBy: { name: 'asc' } }),
    prisma.quiz.findMany({
      where: { batch: { teacherId, archivedAt: null } },
      include: { batch: { select: { name: true, students: { select: { student: { select: { id: true, name: true } } } } } }, attempts: { select: { studentId: true, score: true, total: true } } },
      orderBy: { createdAt: 'desc' },
    }),
    teacherRestrictions(),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Quizzes" description="Post a short quiz to a batch. Students attempt it once and see their score and the right answers." />
      {searchParams.msg && <p className="rounded-md border border-line bg-surface-muted px-3 py-2 text-sm text-ink">{searchParams.msg.slice(0, 300)}</p>}

      <Card>
        <CardHeader>
          <CardTitle>New quiz</CardTitle>
          <CardDescription>
            One question per block: a line starting <code>Q:</code>, then its options starting with <code>-</code>. Mark the right option with <code>*</code> instead.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {locked ? (
            <p className="text-sm text-ink-muted">Quizzes are switched off by admin.</p>
          ) : batches.length === 0 ? (
            <p className="text-sm text-ink-muted">You have no batches yet.</p>
          ) : (
            <form action={createQuiz} className="flex flex-col gap-3 text-sm">
              <AiQuizDraft />
              <div className="flex flex-wrap gap-3">
                <label className="flex flex-col gap-1">
                  Batch
                  <Select name="batchId" required>
                    {batches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </Select>
                </label>
                <label className="flex min-w-60 flex-1 flex-col gap-1">
                  Title
                  <Input name="title" required maxLength={120} placeholder="e.g. Fractions: adding" />
                </label>
              </div>
              <label className="flex flex-col gap-1">
                Questions
                <textarea
                  id="quiz-questions"
                  name="questions"
                  required
                  rows={10}
                  placeholder={EXAMPLE}
                  className="rounded border border-line bg-surface px-3 py-2 font-mono text-sm text-ink focus:border-primary-500 focus:outline-none placeholder:text-ink-subtle"
                />
              </label>
              <div>
                <SubmitButton>Post quiz</SubmitButton>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <OmrTeacher batches={batches} locked={locked} />

      {quizzes.map((q) => {
        const questions = q.questions as unknown as Question[];
        const done = new Map(q.attempts.map((a) => [a.studentId, a]));
        const avg = q.attempts.length ? Math.round((q.attempts.reduce((s, a) => s + a.score / a.total, 0) / q.attempts.length) * 100) : null;
        return (
          <Card key={q.id}>
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle>{q.title}</CardTitle>
                  <CardDescription>
                    {q.batch.name} · {questions.length} questions · posted {formatIstDay(q.createdAt)} · {q.attempts.length} of {q.batch.students.length} attempted
                    {avg !== null && ` · average ${avg}%`}
                  </CardDescription>
                </div>
                {!locked && q.attempts.length === 0 && (
                  <form action={deleteQuiz}>
                    <input type="hidden" name="id" value={q.id} />
                    <button type="submit" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                      Delete
                    </button>
                  </form>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-wrap gap-2 text-sm">
                {q.batch.students.map(({ student }) => {
                  const a = done.get(student.id);
                  return (
                    <li key={student.id} className="rounded-md border border-line px-2.5 py-1">
                      <span className="text-ink">{student.name}</span> <span className="tabular-nums text-ink-muted">{a ? `${a.score}/${a.total}` : 'not yet'}</span>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
