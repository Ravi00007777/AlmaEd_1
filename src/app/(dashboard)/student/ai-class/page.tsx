import { auth } from '@/lib/auth';
import { PageHeader } from '@/components/ui/page-header';
import { AiClassroom } from './ai-classroom';

// Self-paced classes taught by the AI teacher, who also answers every doubt asked there (none goes
// to the batch teacher).
export default async function StudentAiClassPage() {
  const session = await auth();

  return (
    <div>
      <PageHeader title="AI classes" description="Fractions (Class 5, NCERT Maths Mela chapter 2). Join any time: the AI teacher explains the lesson and answers your fraction doubts." />
      <AiClassroom studentName={session!.user.name?.split(' ')[0] || 'You'} />
    </div>
  );
}
