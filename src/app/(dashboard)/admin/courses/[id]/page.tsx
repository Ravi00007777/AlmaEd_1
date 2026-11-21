import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { addLesson, deleteCourse, removeLesson, setCourseDrip, updateCourse } from '@/lib/course-actions';
import { DRIP_DAYS, dripKey } from '@/lib/course';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Input, SubmitButton } from '@/components/form';
import { buttonVariants } from '@/components/ui/button';
import { ConfirmAction } from '@/components/confirm-action';

const area = 'min-h-20 rounded-md border border-line-strong bg-surface px-3 py-2 text-sm font-normal text-ink focus:border-primary-500 focus:outline-none';

export default async function AdminCoursePage({ params }: { params: { id: string } }) {
  const course = await prisma.course.findUnique({
    where: { id: params.id },
    include: { lessons: { orderBy: { position: 'asc' }, include: { _count: { select: { progress: true } } } } },
  });
  if (!course) notFound();
  const drip = (await prisma.appSetting.findUnique({ where: { key: dripKey(course.id) } }))?.value ?? '';

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader title={course.title} description="Course details, then its lessons in order." />
      <Card>
        <CardContent className="pt-5">
          <form action={updateCourse} className="flex flex-col gap-3">
            <input type="hidden" name="id" value={course.id} />
            <Field label="Title">
              <Input name="title" required maxLength={120} defaultValue={course.title} />
            </Field>
            <Field label="Description">
              <textarea name="description" maxLength={2000} defaultValue={course.description ?? ''} className={area} />
            </Field>
            <Field label="Price in rupees (optional; shown on the public page only if set)">
              <Input name="price" type="number" min={1} defaultValue={course.price ?? ''} className="w-40" />
            </Field>
            <Field label="Bundle (optional; courses with the same name are grouped on the public Courses page)">
              <Input name="bundle" maxLength={80} defaultValue={course.bundle ?? ''} placeholder="e.g. Class 6 Maths" />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="published" defaultChecked={course.published} /> Published (students and the public Courses page can see it)
            </label>
            <div>
              <SubmitButton>Save</SubmitButton>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>How lessons open</CardTitle>
          <CardDescription>All at once, or one by one (like Wise&rsquo;s drip): each lesson opens when the student marks the one before done, and optionally only some days after.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={setCourseDrip} className="flex flex-wrap items-end gap-3 text-sm">
            <input type="hidden" name="id" value={course.id} />
            <select name="drip" defaultValue={drip} className="h-9 rounded-md border border-line-strong bg-surface px-2 text-sm text-ink">
              <option value="">All lessons open at once</option>
              {DRIP_DAYS.map((d) => (
                <option key={d} value={String(d)}>
                  {d === 0 ? 'One by one, when the one before is done' : `One by one, at least ${d} ${d === 1 ? 'day' : 'days'} apart`}
                </option>
              ))}
            </select>
            <SubmitButton>Save</SubmitButton>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Lessons</CardTitle>
          <CardDescription>Paste a YouTube link (unlisted is fine). The number after each lesson is how many students finished it.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {course.lessons.length > 0 && (
            <ol className="flex flex-col divide-y divide-line text-sm">
              {course.lessons.map((l, i) => (
                <li key={l.id} className="flex items-center justify-between gap-3 py-2">
                  <span>
                    <span className="tabular-nums text-ink-subtle">{i + 1}.</span> <span className="font-medium text-ink">{l.title}</span>{' '}
                    <span className="text-xs text-ink-subtle">· {l._count.progress} done</span>
                  </span>
                  <form action={removeLesson}>
                    <input type="hidden" name="id" value={l.id} />
                    <button type="submit" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                      Remove
                    </button>
                  </form>
                </li>
              ))}
            </ol>
          )}
          <form action={addLesson} className="flex flex-col gap-3 border-t border-line pt-4">
            <input type="hidden" name="courseId" value={course.id} />
            <Field label="Lesson title">
              <Input name="title" required maxLength={120} />
            </Field>
            <Field label="YouTube link">
              <Input name="video" required placeholder="https://youtu.be/…" />
            </Field>
            <Field label="Notes (optional)">
              <textarea name="notes" maxLength={2000} className={area} />
            </Field>
            <div>
              <SubmitButton>Add lesson</SubmitButton>
            </div>
          </form>
        </CardContent>
      </Card>

      <div>
        <ConfirmAction action={deleteCourse} fields={{ id: course.id }} label="Delete course" question="Delete this course, its lessons and students’ progress?" confirmLabel="Delete" />
      </div>
    </div>
  );
}
