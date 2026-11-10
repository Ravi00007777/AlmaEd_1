import Link from 'next/link';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatIstDay } from '@/lib/ist';
import type { Question } from '@/lib/quiz';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Badge } from '@/components/ui/badge';
import { BookOpenIcon } from '@/components/ui/icons';

// The student's quizzes, newest first: to attempt, or their score.
export default async function StudentQuizzesPage() {
  const session = await auth();
  const studentId = session!.user.id;
  const quizzes = await prisma.quiz.findMany({
    where: { batch: { archivedAt: null, students: { some: { studentId } } } },
    include: { batch: { select: { name: true } }, attempts: { where: { studentId }, select: { score: true, total: true } } },
    orderBy: { createdAt: 'desc' },
  });

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <PageHeader title="Quizzes" description="Quizzes from your teachers. You get one try at each, then see the right answers." />
      {quizzes.length === 0 ? (
        <Card>
          <div className="p-5">
            <EmptyState icon={<BookOpenIcon className="h-8 w-8" />} title="No quizzes yet" description="Your teacher’s quizzes will appear here." />
          </div>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-2">
            <ul className="flex flex-col divide-y divide-line">
              {quizzes.map((q) => {
                const a = q.attempts[0];
                return (
                  <li key={q.id}>
                    <Link href={`/student/quizzes/${q.id}`} className="flex items-center justify-between gap-3 py-3 text-sm hover:text-primary-600">
                      <span>
                        <span className="block font-medium text-ink">{q.title}</span>
                        <span className="text-xs text-ink-subtle">
                          {q.batch.name} · {(q.questions as unknown as Question[]).length} questions · {formatIstDay(q.createdAt)}
                        </span>
                      </span>
                      {a ? <Badge variant="success">{a.score}/{a.total}</Badge> : <Badge variant="warning">Attempt</Badge>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
