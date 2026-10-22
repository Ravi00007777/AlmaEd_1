import Link from 'next/link';
import { notFound } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-header';
import { studentGate } from '@/lib/ai-classes/access';
import { CLASSES } from '@/lib/ai-classes/lesson';
import { giveConsent, requestSeat } from './actions';

// AI general classes: self-paced classes taught by Almo, who answers doubts on the spot. Separate
// from the AI class at /student/ai-class. Off unless AI_CLASSES_ENABLED=true; open only to students in
// a founding cohort whose parent has consented.
export default async function AiGeneralClassesPage() {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') notFound();
  const gate = await studentGate(session.user.id);
  if (gate === 'off') notFound();
  const header = <PageHeader title="AI general classes" description="Join a class any time. Almo teaches it on the whiteboard; raise your hand to ask a doubt." />;

  if (gate === 'request-seat') {
    const pending = await prisma.aiClassSeatRequest.findFirst({ where: { studentId: session.user.id, status: 'pending' }, select: { id: true } });
    return (
      <div className="max-w-xl">
        {header}
        <div className="rounded-2xl border-2 border-slate-200 bg-white p-5">
          <p className="text-lg font-semibold text-slate-900">Seats are limited for now</p>
          {pending ? (
            <p className="mt-2 text-slate-600">Your request is in. We will let you know when your seat is ready.</p>
          ) : (
            <form action={requestSeat} className="mt-3 flex flex-col gap-3">
              <label className="text-sm text-slate-700" htmlFor="note">
                Anything we should know? (optional)
              </label>
              <textarea id="note" name="note" maxLength={300} rows={2} className="rounded-xl border-2 border-slate-300 p-3" />
              <button className="min-h-[52px] rounded-xl bg-blue-600 px-6 text-lg font-semibold text-white">Request a seat</button>
            </form>
          )}
        </div>
      </div>
    );
  }

  if (gate === 'consent') {
    return (
      <div className="max-w-xl">
        {header}
        <form action={giveConsent} className="flex flex-col gap-3 rounded-2xl border-2 border-slate-200 bg-white p-5">
          <p className="text-lg font-semibold text-slate-900">For a parent: before the first class</p>
          <ul className="list-disc space-y-1 pl-5 text-slate-700">
            <li>Almo is an AI tutor. It can make mistakes; a teacher reviews flagged answers.</li>
            <li>Spoken doubts are turned into text on this device. The voice recording is never uploaded or kept.</li>
            <li>Doubts are answered by Google&apos;s Gemini AI. We send only the doubt text (names and numbers removed) and the lesson; Google may use it to improve its services.</li>
            <li>We keep the typed doubts, answers and practice progress so mentors can help your child.</li>
            <li>Weekly summaries are reviewed by a mentor before anything is shared with you.</li>
          </ul>
          <label className="text-sm text-slate-700" htmlFor="parentName">
            Parent or guardian name
          </label>
          <input id="parentName" name="parentName" required minLength={2} maxLength={100} className="min-h-[48px] rounded-xl border-2 border-slate-300 px-3" />
          <label className="flex items-start gap-3 text-slate-800">
            <input type="checkbox" name="agree" required className="mt-1 h-5 w-5" />I am the parent or guardian and I agree to the above.
          </label>
          <button className="min-h-[52px] rounded-xl bg-blue-600 px-6 text-lg font-semibold text-white">Give consent</button>
        </form>
      </div>
    );
  }

  return (
    <div>
      {header}
      <div className="grid gap-4 sm:grid-cols-2">
        {CLASSES.map((c) => (
          <div key={c.id} className="flex flex-col gap-3 rounded-2xl border-2 border-slate-200 bg-white p-5">
            <Link href={`/student/ai-general/${c.id}`} className="block hover:text-blue-700">
              <p className="text-xl font-semibold text-slate-900">{c.title}</p>
              <p className="mt-1 text-slate-600">
                {c.subtitle} · {c.lesson.topics.length} topics
              </p>
            </Link>
            <Link href={`/student/ai-general/${c.id}/practice`} className="inline-flex min-h-[48px] items-center justify-center rounded-xl border-2 border-blue-600 px-4 font-semibold text-blue-700">
              Practise
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
