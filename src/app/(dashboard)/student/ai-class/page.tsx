import { auth } from '@/lib/auth';
import { PageHeader } from '@/components/ui/page-header';
import { prisma } from '@/lib/prisma';
import { CHECK_LESSON } from '@/lib/fraction-check';
import { AiClassroom } from './ai-classroom';
import { CONTACT_WHATSAPP, trialOver } from '@/lib/trial';

// Self-paced classes taught by the AI teacher, who also answers every doubt asked there (none goes
// to the batch teacher).
export default async function StudentAiClassPage() {
  const session = await auth();
  // A free trial that has ended: a way to continue instead of the classes.
  const me = await prisma.user.findUnique({ where: { id: session!.user.id }, select: { trialEndsAt: true } });
  if (trialOver(me?.trialEndsAt)) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center gap-4 rounded-2xl border border-line bg-surface p-8 text-center">
        <p className="text-2xl font-bold text-ink">Your free trial has ended</p>
        <p className="text-ink-muted">
          We hope {session!.user.name?.split(' ')[0] || 'you'} enjoyed learning with Almo. To keep going with the AI classes, the games and live 1-on-1
          classes with a mentor, talk to us.
        </p>
        <a href={CONTACT_WHATSAPP} target="_blank" rel="noreferrer" className="rounded-xl bg-primary-600 px-6 py-3 font-semibold text-white hover:bg-primary-700">
          Talk to us on WhatsApp
        </a>
      </div>
    );
  }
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
