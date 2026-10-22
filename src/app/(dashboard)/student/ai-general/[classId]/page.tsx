import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { studentGate } from '@/lib/ai-classes/access';
import { findClass } from '@/lib/ai-classes/lesson';
import { Classroom } from '../classroom';

// One class. It carries on after the last beat the student finished, or starts at ?from=<beatId>
// (the practice page sends a student back to a beat to watch again).
export default async function AiGeneralClassPage({ params, searchParams }: { params: { classId: string }; searchParams: { from?: string } }) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') notFound();
  const gate = await studentGate(session.user.id);
  if (gate === 'off') notFound();
  if (gate !== 'open') redirect('/student/ai-general');
  const c = findClass(params.classId);
  if (!c) notFound();
  const beats = c.lesson.beats;
  let startBeat = beats.findIndex((b) => b.id === searchParams.from);
  if (startBeat < 0) {
    const p = await prisma.aiClassProgress.findUnique({ where: { studentId_lessonId: { studentId: session.user.id, lessonId: c.id } }, select: { lastBeatId: true } });
    const last = beats.findIndex((b) => b.id === p?.lastBeatId);
    startBeat = last >= 0 && last + 1 < beats.length ? last + 1 : 0;
  }
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/student/ai-general" className="mb-3 inline-block py-2 text-sm text-blue-700">
        ← AI general classes
      </Link>
      <Classroom lesson={c.lesson} narration={c.narration} startBeat={startBeat} />
    </div>
  );
}
