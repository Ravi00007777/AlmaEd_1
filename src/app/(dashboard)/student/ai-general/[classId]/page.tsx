import Link from 'next/link';
import { notFound } from 'next/navigation';
import { aiClassesEnabled } from '@/lib/ai-classes/flag';
import { findClass } from '@/lib/ai-classes/lesson';
import { Classroom } from '../classroom';

export default async function AiGeneralClassPage({ params }: { params: { classId: string } }) {
  const c = aiClassesEnabled() ? findClass(params.classId) : null;
  if (!c) notFound();
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/student/ai-general" className="mb-3 inline-block py-2 text-sm text-blue-700">
        ← AI general classes
      </Link>
      <Classroom lesson={c.lesson} narration={c.narration} startBeat={0} />
    </div>
  );
}
