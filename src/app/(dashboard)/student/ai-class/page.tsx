import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-header';
import { AiClassroom } from './ai-classroom';

// Self-paced classes taught by the AI teacher, with doubts answered by AI. The student's batches
// are where a doubt goes when the AI can't answer it.
export default async function StudentAiClassPage() {
  const session = await auth();
  const memberships = await prisma.batchStudent.findMany({
    where: { studentId: session!.user.id, batch: { archivedAt: null } },
    select: { batch: { select: { id: true, name: true } } },
  });

  return (
    <div>
      <PageHeader title="AI classes" description="Fractions (Class 5, NCERT Maths Mela chapter 2). Join any time: the AI teacher explains the lesson and answers your fraction doubts." />
      <AiClassroom studentId={session!.user.id} studentName={session!.user.name?.split(' ')[0] || 'You'} batches={memberships.map((m) => m.batch)} />
    </div>
  );
}
