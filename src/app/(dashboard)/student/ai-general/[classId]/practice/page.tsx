import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { studentGate } from '@/lib/ai-classes/access';
import { findClass } from '@/lib/ai-classes/lesson';
import { PracticeRoom } from './practice-room';

// Practice on its own: the next-best question for this student (mastery.ts), with a way back to the
// lesson beat when a concept needs teaching again.
export default async function AiGeneralPracticePage({ params }: { params: { classId: string } }) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') notFound();
  const gate = await studentGate(session.user.id);
  if (gate === 'off') notFound();
  if (gate !== 'open') redirect('/student/ai-general');
  const c = findClass(params.classId);
  if (!c) notFound();
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/student/ai-general" className="mb-3 inline-block py-2 text-sm text-blue-700">
        ← AI general classes
      </Link>
      <PracticeRoom lessonId={c.id} narration={c.narration} />
    </div>
  );
}
