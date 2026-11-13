import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getInactiveUserIds } from '@/lib/user-status';
import { removeTeacher } from './actions';
import { ConfirmAction } from '@/components/confirm-action';
import { ResetPasswordButton } from '@/components/reset-password-button';
import { AltEmailsEditor } from '@/components/alt-emails-editor';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table';
import { EmptyState } from '@/components/ui/empty-state';
import { Avatar } from '@/components/ui/avatar';
import { buttonVariants } from '@/components/ui/button';
import { PlusIcon, UsersIcon } from '@/components/ui/icons';
import { SubmitButton } from '@/components/form';
import { saveTeacherRestrictions, teacherRestrictions } from '@/lib/teacher-restrictions';

export default async function TeachersPage() {
  const allTeachers = await prisma.user.findMany({
    where: { role: 'TEACHER' },
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { teachingBatches: { where: { archivedAt: null } } } } },
  });

  const inactiveIds = await getInactiveUserIds(allTeachers.map((t) => t.id));
  const teachers = allTeachers.filter((t) => !inactiveIds.has(t.id));
  const locked = await teacherRestrictions();

  // Students' star ratings of the last 90 days, each counted for whoever taught the class (as marked, else the batch's teacher).
  const ratings = new Map<string, { sum: number; n: number }>();
  for (const f of await prisma.classFeedback.findMany({
    where: { createdAt: { gte: new Date(Date.now() - 90 * 864e5) } },
    select: { stars: true, class: { select: { takenById: true, batch: { select: { teacherId: true } } } } },
  })) {
    const id = f.class.takenById ?? f.class.batch.teacherId;
    const r = ratings.get(id) ?? { sum: 0, n: 0 };
    ratings.set(id, { sum: r.sum + f.stars, n: r.n + 1 });
  }

  return (
    <div>
      <PageHeader
        title="Teachers"
        action={
          <Link href="/admin/teachers/new" className={buttonVariants({ size: 'sm' })}>
            <PlusIcon className="h-4 w-4" />
            Add teacher
          </Link>
        }
      />
      <Card>
        <div className="p-4 sm:p-6">
          {teachers.length === 0 ? (
            <EmptyState
              icon={<UsersIcon className="h-8 w-8" />}
              title="No teachers yet"
              description="Add a teacher to start assigning batches."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>WhatsApp</TableHead>
                  <TableHead>Batches</TableHead>
                  <TableHead>Rating (90 days)</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {teachers.map((teacher) => (
                  <TableRow key={teacher.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar name={teacher.name} image={teacher.image} />
                        <Link href={`/admin/teachers/${teacher.id}`} className="font-medium text-ink hover:text-primary-600">
                          {teacher.name}
                        </Link>
                      </div>
                    </TableCell>
                    <TableCell>
                      <AltEmailsEditor userId={teacher.id} mainEmail={teacher.email} altEmails={teacher.altEmails} compact />
                    </TableCell>
                    <TableCell>{teacher.phone ?? '—'}</TableCell>
                    <TableCell>{teacher._count.teachingBatches}</TableCell>
                    <TableCell>
                      {ratings.get(teacher.id)
                        ? `${(ratings.get(teacher.id)!.sum / ratings.get(teacher.id)!.n).toFixed(1)} ★ (${ratings.get(teacher.id)!.n})`
                        : '—'}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-start justify-end gap-2">
                        <ResetPasswordButton userId={teacher.id} name={teacher.name} />
                        <ConfirmAction
                          action={removeTeacher}
                          fields={{ teacherId: teacher.id }}
                          label="Remove"
                          question={`Remove ${teacher.name}? They can no longer log in.`}
                          confirmLabel="Yes, remove"
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </Card>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>What teachers can change</CardTitle>
          <CardDescription>Applies to every teacher.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={saveTeacherRestrictions} className="flex flex-col gap-3 text-sm text-ink">
            <label className="flex items-start gap-2">
              <input type="checkbox" name="scheduling" defaultChecked={locked.scheduling} className="mt-0.5" />
              <span>
                Only admin changes class times
                <span className="block text-xs text-ink-subtle">Teachers can’t ask to move a class, or approve students’ move and extra class requests. Those come to you.</span>
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input type="checkbox" name="quizzes" defaultChecked={locked.quizzes} className="mt-0.5" />
              <span>
                Teachers can’t post or delete quizzes
                <span className="block text-xs text-ink-subtle">Quizzes already posted stay for students.</span>
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input type="checkbox" name="credits" defaultChecked={locked.credits} className="mt-0.5" />
              <span>
                Teachers can add class credits
                <span className="block text-xs text-ink-subtle">For their own students, from their home page. It shows in Activity, and on Class credits.</span>
              </span>
            </label>
            <div>
              <SubmitButton>Save</SubmitButton>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
