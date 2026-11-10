import { notFound } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import type { Question } from '@/lib/quiz';
import { submitQuiz } from '@/lib/quiz-actions';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { SubmitButton } from '@/components/form';
import { cn } from '@/components/ui/cn';

// Take the quiz (one try), or after it the score with each question's right answer.
export default async function StudentQuizPage({ params }: { params: { id: string } }) {
  const session = await auth();
  const studentId = session!.user.id;
  const quiz = await prisma.quiz.findFirst({
    where: { id: params.id, batch: { archivedAt: null, students: { some: { studentId } } } },
    include: { batch: { select: { name: true } }, attempts: { where: { studentId } } },
  });
  if (!quiz) notFound();
  const questions = quiz.questions as unknown as Question[];
  const attempt = quiz.attempts[0];

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <PageHeader
        title={quiz.title}
        description={attempt ? `You scored ${attempt.score} out of ${attempt.total}. The right answers are in green.` : `${quiz.batch.name} · ${questions.length} questions · one try`}
      />
      <form action={submitQuiz} className="flex flex-col gap-4">
        <input type="hidden" name="quizId" value={quiz.id} />
        {questions.map((q, i) => (
          <Card key={i}>
            <CardContent className="flex flex-col gap-2">
              <p className="text-sm font-medium text-ink">
                {i + 1}. {q.prompt}
              </p>
              <div className="flex flex-col gap-1">
                {q.options.map((o, j) => {
                  const picked = attempt?.answers[i] === j;
                  return (
                    <label
                      key={j}
                      className={cn(
                        'flex items-center gap-2 rounded-md border px-3 py-2 text-sm',
                        !attempt && 'cursor-pointer border-line hover:bg-surface-muted',
                        attempt && j === q.answer && 'border-success-line bg-success-soft text-ink',
                        attempt && picked && j !== q.answer && 'border-danger-line bg-danger-soft text-ink',
                        attempt && !picked && j !== q.answer && 'border-line text-ink-muted',
                      )}
                    >
                      <input type="radio" name={`q${i}`} value={j} required={!attempt} disabled={!!attempt} defaultChecked={picked} />
                      {o}
                    </label>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        ))}
        {!attempt && (
          <div>
            <SubmitButton>Submit answers</SubmitButton>
          </div>
        )}
      </form>
    </div>
  );
}
