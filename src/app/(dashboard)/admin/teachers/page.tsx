import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getInactiveUserIds } from '@/lib/user-status';
import { removeTeacher } from './actions';
import { ConfirmAction } from '@/components/confirm-action';
import { ResetPasswordButton } from '@/components/reset-password-button';
import { AltEmailsEditor } from '@/components/alt-emails-editor';
import { PageHeader } from '@/components/ui/page-header';
import { Card } from '@/components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table';
import { EmptyState } from '@/components/ui/empty-state';
import { Avatar } from '@/components/ui/avatar';
import { buttonVariants } from '@/components/ui/button';
import { PlusIcon, UsersIcon } from '@/components/ui/icons';

export default async function TeachersPage() {
  const allTeachers = await prisma.user.findMany({
    where: { role: 'TEACHER' },
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { teachingBatches: { where: { archivedAt: null } } } } },
  });

  const inactiveIds = await getInactiveUserIds(allTeachers.map((t) => t.id));
  const teachers = allTeachers.filter((t) => !inactiveIds.has(t.id));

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
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {teachers.map((teacher) => (
                  <TableRow key={teacher.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar name={teacher.name} image={teacher.image} />
                        <span className="font-medium text-ink">{teacher.name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <AltEmailsEditor userId={teacher.id} mainEmail={teacher.email} altEmails={teacher.altEmails} compact />
                    </TableCell>
                    <TableCell>{teacher.phone ?? '—'}</TableCell>
                    <TableCell>{teacher._count.teachingBatches}</TableCell>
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
    </div>
  );
}
