import Link from 'next/link';
import { notFound } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { toggleLessonDone } from '@/lib/course-actions';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { SubmitButton } from '@/components/form';
import { cn } from '@/components/ui/cn';
import { CheckIcon } from '@/components/ui/icons';

// One course: the chosen lesson's video (default: the first not done), and the lesson list.
export default async function StudentCoursePage({ params, searchParams }: { params: { id: string }; searchParams: { lesson?: string } }) {
  const studentId = (await auth())!.user.id;
  const course = await prisma.course.findFirst({
    where: { id: params.id, published: true },
    include: { lessons: { orderBy: { position: 'asc' }, include: { progress: { where: { studentId }, select: { doneAt: true } } } } },
  });
  if (!course) notFound();
  const lessons = course.lessons.map((l, i) => ({ ...l, n: i + 1, done: l.progress.length > 0 }));
  const current = lessons.find((l) => l.id === searchParams.lesson) ?? lessons.find((l) => !l.done) ?? lessons[0];

  return (
    <div className="flex max-w-4xl flex-col gap-4">
      <PageHeader title={course.title} description={course.description ?? undefined} />
      {lessons.length > 0 && lessons.every((l) => l.done) && (
        <Link href={`/certificate/${course.id}`} className="flex items-center justify-between gap-3 rounded-md border border-success-line bg-success-soft px-4 py-3 text-sm text-success">
          <span>You finished every lesson. Your certificate is ready.</span>
          <span className="font-medium">View certificate →</span>
        </Link>
      )}
      {current ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_16rem]">
          <Card>
            <CardContent className="flex flex-col gap-3 pt-4">
              <div className="aspect-video overflow-hidden rounded-md bg-ink">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${current.videoId}?rel=0`}
                  title={current.title}
                  allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                  className="h-full w-full"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-semibold text-ink">
                  {current.n}. {current.title}
                </h2>
                <form action={toggleLessonDone}>
                  <input type="hidden" name="lessonId" value={current.id} />
                  <SubmitButton>{current.done ? 'Mark not done' : 'Mark as done'}</SubmitButton>
                </form>
              </div>
              {current.notes && <p className="whitespace-pre-line text-sm text-ink-muted">{current.notes}</p>}
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-2">
              <ol className="flex flex-col divide-y divide-line text-sm">
                {lessons.map((l) => (
                  <li key={l.id}>
                    <Link
                      href={`/student/courses/${course.id}?lesson=${l.id}`}
                      className={cn('flex items-center gap-2 py-2.5 hover:text-primary-600', l.id === current.id ? 'font-semibold text-primary-600' : 'text-ink')}
                    >
                      {l.done ? <CheckIcon className="h-4 w-4 shrink-0 text-success" /> : <span className="w-4 shrink-0 text-center text-xs text-ink-subtle">{l.n}</span>}
                      {l.title}
                    </Link>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      ) : (
        <p className="text-sm text-ink-muted">No lessons yet.</p>
      )}
    </div>
  );
}
