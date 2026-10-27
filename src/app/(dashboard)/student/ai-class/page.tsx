import { auth } from '@/lib/auth';
import { PageHeader } from '@/components/ui/page-header';
import { prisma } from '@/lib/prisma';
import { CHECK_LESSON } from '@/lib/fraction-check';
import { AiClassroom } from './ai-classroom';

// Self-paced classes taught by the AI teacher, who also answers every doubt asked there (none goes
// to the batch teacher).
export default async function StudentAiClassPage() {
  const session = await auth();
  // This student's latest before-and-after check scores (out of 5), if taken.
  const rows = await prisma.aiClassAttempt
    .findMany({ where: { studentId: session!.user.id, lessonId: { in: Object.values(CHECK_LESSON) } }, select: { lessonId: true, solved: true, startedAt: true } })
    .catch(() => []);
  const latest = (lessonId: string) => {
    const mine = rows.filter((r) => r.lessonId === lessonId);
    const at = Math.max(0, ...mine.map((r) => r.startedAt.getTime()));
    const last = mine.filter((r) => r.startedAt.getTime() === at);
    return last.length ? last.filter((r) => r.solved).length : undefined;
  };
  const checks = { pre: latest(CHECK_LESSON.pre), post: latest(CHECK_LESSON.post) };

  return (
    <div>
      <PageHeader title="AI classes" description="Fractions (Class 5, NCERT Maths Mela chapter 2). Join any time: the AI teacher explains the lesson and answers your fraction doubts." />
      <AiClassroom studentName={session!.user.name?.split(' ')[0] || 'You'} checks={checks} />
    </div>
  );
}
