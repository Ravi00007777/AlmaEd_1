import Link from 'next/link';
import { notFound } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatIstDay } from '@/lib/ist';
import { Logo } from '@/components/ui/logo';
import { PrintButton } from '@/components/print-button';

// A completion certificate for a recorded course: the student's own, once every lesson is marked done.
// Outside the dashboard layout so it prints as one clean page.
export default async function CertificatePage({ params }: { params: { id: string } }) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') notFound();
  const studentId = session.user.id;
  const course = await prisma.course.findFirst({
    where: { id: params.id, published: true },
    select: { title: true, lessons: { select: { progress: { where: { studentId }, select: { doneAt: true } } } } },
  });
  if (!course || course.lessons.length === 0 || course.lessons.some((l) => l.progress.length === 0)) notFound();
  const student = await prisma.user.findUnique({ where: { id: studentId }, select: { name: true } });
  const finished = new Date(Math.max(...course.lessons.map((l) => l.progress[0].doneAt.getTime())));

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-canvas p-4 print:bg-white print:p-0">
      <div className="flex w-full max-w-3xl flex-col items-center gap-6 rounded-lg border-4 border-double border-primary-600 bg-surface px-6 py-12 text-center sm:px-12">
        <Logo className="text-2xl" />
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-subtle">Certificate of completion</p>
        <p className="text-sm text-ink-muted">This certifies that</p>
        <p className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{student?.name}</p>
        <p className="text-sm text-ink-muted">has completed every lesson of the course</p>
        <p className="text-xl font-semibold text-primary-600">{course.title}</p>
        <p className="text-sm text-ink-muted">on {formatIstDay(finished)}</p>
        <p className="mt-6 border-t border-line pt-3 text-xs text-ink-subtle">AlmaED · {new URL(process.env.NEXTAUTH_URL || 'https://alma-ed-1.vercel.app').host}</p>
      </div>
      <div className="flex gap-3 print:hidden">
        <PrintButton />
        <Link href={`/student/courses/${params.id}`} className="self-center text-sm font-medium text-ink-subtle hover:text-ink">
          Back to the course
        </Link>
      </div>
    </main>
  );
}
