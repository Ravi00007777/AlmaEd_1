import Link from 'next/link';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Badge } from '@/components/ui/badge';
import { VideoIcon } from '@/components/ui/icons';

// Published self-paced courses, with how far the student has got in each.
export default async function StudentCoursesPage() {
  const studentId = (await auth())!.user.id;
  const courses = await prisma.course.findMany({
    where: { published: true },
    include: { lessons: { select: { _count: { select: { progress: { where: { studentId } } } } } } },
    orderBy: { createdAt: 'desc' },
  });

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <PageHeader title="Courses" description="Recorded lessons to watch at your own pace. Tick each one off when you finish it." />
      {courses.length === 0 ? (
        <Card>
          <div className="p-5">
            <EmptyState icon={<VideoIcon className="h-8 w-8" />} title="No courses yet" description="Courses will appear here when they’re ready." />
          </div>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-2">
            <ul className="flex flex-col divide-y divide-line">
              {courses.map((c) => {
                const done = c.lessons.filter((l) => l._count.progress > 0).length;
                return (
                  <li key={c.id}>
                    <Link href={`/student/courses/${c.id}`} className="flex items-center justify-between gap-3 py-3 text-sm hover:text-primary-600">
                      <span>
                        <span className="block font-medium text-ink">{c.title}</span>
                        {c.description && <span className="line-clamp-1 text-xs text-ink-subtle">{c.description}</span>}
                      </span>
                      <Badge variant={c.lessons.length > 0 && done === c.lessons.length ? 'success' : 'neutral'}>
                        {done}/{c.lessons.length}
                      </Badge>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
