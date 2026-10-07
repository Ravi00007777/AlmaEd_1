import { prisma } from '@/lib/prisma';
import { getInactiveUserIds } from '@/lib/user-status';
import { createBatch } from '../actions';
import { NewBatchForm } from './form';
import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { ChevronLeftIcon } from '@/components/ui/icons';

export default async function NewBatchPage() {
  const [allTeachers, allStudents] = await Promise.all([
    prisma.user.findMany({ where: { role: 'TEACHER' }, orderBy: { name: 'asc' } }),
    prisma.user.findMany({ where: { role: 'STUDENT' }, orderBy: { name: 'asc' } }),
  ]);

  const inactiveIds = await getInactiveUserIds([...allTeachers, ...allStudents].map((u) => u.id));
  const teachers = allTeachers.filter((t) => !inactiveIds.has(t.id));
  const students = allStudents.filter((s) => !inactiveIds.has(s.id));

  return (
    <div className="mx-auto max-w-lg">
      <Link href="/admin/batches" className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-ink-subtle transition-colors hover:text-ink">
        <ChevronLeftIcon className="h-4 w-4" />
        Batches
      </Link>
      <Card>
        <CardHeader>
          <CardTitle>Create a batch</CardTitle>
        </CardHeader>
        <CardContent>
          <NewBatchForm teachers={teachers} students={students} action={createBatch} />
        </CardContent>
      </Card>
    </div>
  );
}
