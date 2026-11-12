import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getInactiveUserIds } from '@/lib/user-status';
import { removeStudent } from './actions';
import { ConfirmAction } from '@/components/confirm-action';
import { ResetPasswordButton } from '@/components/reset-password-button';
import { AltEmailsEditor } from '@/components/alt-emails-editor';
import { ParentPhoneForm } from './parent-phone-form';
import { PageHeader } from '@/components/ui/page-header';
import { Card } from '@/components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table';
import { EmptyState } from '@/components/ui/empty-state';
import { Avatar } from '@/components/ui/avatar';
import { buttonVariants } from '@/components/ui/button';
import { GraduationCapIcon, PlusIcon } from '@/components/ui/icons';

export default async function StudentsPage() {
  const allStudents = await prisma.user.findMany({
    where: { role: 'STUDENT' },
    orderBy: { createdAt: 'desc' },
    include: { details: true, _count: { select: { batchMemberships: { where: { batch: { archivedAt: null } } } } } },
  });

  const inactiveIds = await getInactiveUserIds(allStudents.map((s) => s.id));
  const students = allStudents.filter((s) => !inactiveIds.has(s.id));

  return (
    <div>
      <PageHeader
        title="Students"
        description="Added by admin only. Assign them to a batch from the batch page."
        action={
          <div className="flex flex-wrap gap-2">
            <a href="/admin/students/export" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
              Download CSV
            </a>
            <Link href="/admin/students/new" className={buttonVariants({ size: 'sm' })}>
              <PlusIcon className="h-4 w-4" />
              Add student
            </Link>
          </div>
        }
      />
      <Card>
        <div className="p-4 sm:p-6">
          {students.length === 0 ? (
            <EmptyState
              icon={<GraduationCapIcon className="h-8 w-8" />}
              title="No students yet"
              description="Add a student to get started."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>WhatsApp</TableHead>
                  <TableHead>Parent number</TableHead>
                  <TableHead>Tag</TableHead>
                  <TableHead>Batches</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((student) => (
                  <TableRow key={student.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar name={student.name} image={student.image} />
                        <span>
                          <span className="block font-medium text-ink">{student.name}</span>
                          {student.details && (
                            <span className="text-xs text-ink-subtle">
                              {[student.details.grade, student.details.board, student.details.school, student.details.parentName && `Parent: ${student.details.parentName}`].filter(Boolean).join(' · ')}
                            </span>
                          )}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <AltEmailsEditor userId={student.id} mainEmail={student.email} altEmails={student.altEmails} compact />
                    </TableCell>
                    <TableCell>{student.phone ?? '—'}</TableCell>
                    <TableCell>
                      <ParentPhoneForm key={student.parentPhone ?? ''} studentId={student.id} parentPhone={student.parentPhone} />
                    </TableCell>
                    <TableCell className="font-mono text-xs font-medium text-ink-muted">{student.waTag ? `#${student.waTag}` : '—'}</TableCell>
                    <TableCell>{student._count.batchMemberships}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-start justify-end gap-2">
                        <ResetPasswordButton userId={student.id} name={student.name} />
                        <ConfirmAction
                          action={removeStudent}
                          fields={{ studentId: student.id }}
                          label="Remove"
                          question={`Remove ${student.name}? They can no longer log in.`}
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
