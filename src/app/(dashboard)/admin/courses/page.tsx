import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { createCourse } from '@/lib/course-actions';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Input, SubmitButton } from '@/components/form';
import { Badge } from '@/components/ui/badge';

// Self-paced courses: YouTube lessons students watch in order. Published ones show to every
// student and on the public /courses page.
export default async function AdminCoursesPage() {
  const courses = await prisma.course.findMany({ include: { _count: { select: { lessons: true } } }, orderBy: { createdAt: 'desc' } });
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <PageHeader title="Courses" description="Recorded lessons students go through at their own pace. Published courses show to all students and on the public Courses page." />
      <form action={createCourse} className="flex items-end gap-3">
        <Input name="title" required maxLength={120} placeholder="New course title" className="flex-1" />
        <SubmitButton>Create</SubmitButton>
      </form>
      {courses.length > 0 && (
        <Card>
          <CardContent className="pt-2">
            <ul className="flex flex-col divide-y divide-line text-sm">
              {courses.map((c) => (
                <li key={c.id}>
                  <Link href={`/admin/courses/${c.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-primary-600">
                    <span className="font-medium text-ink">{c.title}</span>
                    <span className="flex items-center gap-2 text-xs text-ink-subtle">
                      {c._count.lessons} lessons {c.published ? <Badge variant="success">Published</Badge> : <Badge>Draft</Badge>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
