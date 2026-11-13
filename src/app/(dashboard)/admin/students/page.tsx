import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getInactiveUserIds } from '@/lib/user-status';
import { removeStudent } from './actions';
import { ConfirmAction } from '@/components/confirm-action';
import { ResetPasswordButton } from '@/components/reset-password-button';
import { AltEmailsEditor } from '@/components/alt-emails-editor';
import { ParentPhoneForm } from './parent-phone-form';
import { saveStudentNote } from '@/lib/student-note-actions';
import { pointWeights, savePointWeights } from '@/lib/leaderboard-points';
import { ACTIVITY_LABELS } from '@/lib/leaderboard';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SubmitButton } from '@/components/form';
import { linkSiblings, unlinkSibling } from '@/lib/family-actions';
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
  // Admin's private notes, never shown to students or teachers.
  const notes = new Map((await prisma.studentNote.findMany()).map((n) => [n.studentId, n.body]));
  // Families: siblings linked so each child's login shows the others (student Family page).
  const name = new Map(allStudents.map((s) => [s.id, s.name]));
  const families = Object.values(
    Object.groupBy(await prisma.familyMember.findMany({ orderBy: { createdAt: 'asc' } }), (m) => m.familyId),
  ).map((ms) => ms!.filter((m) => name.has(m.studentId)));
  const sorted = [...students].sort((a, b) => a.name.localeCompare(b.name));
  const weights = await pointWeights();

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
                          <details className="mt-1 max-w-xs">
                            <summary className="cursor-pointer truncate text-xs text-primary-600">{notes.get(student.id) ?? 'Add private note'}</summary>
                            <form action={saveStudentNote} className="mt-2 flex flex-col gap-2">
                              <input type="hidden" name="studentId" value={student.id} />
                              <textarea
                                name="body"
                                maxLength={2000}
                                defaultValue={notes.get(student.id) ?? ''}
                                placeholder="Only admins see this."
                                aria-label={`Private note on ${student.name}`}
                                className="min-h-20 rounded-md border border-line-strong bg-surface px-2 py-1.5 text-xs text-ink focus:border-primary-500 focus:outline-none"
                              />
                              <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'self-start' })}>
                                Save note
                              </button>
                            </form>
                          </details>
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
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Leaderboard points</CardTitle>
          <CardDescription>What each activity is worth on students’ leaderboard. 0 leaves it out; levels go by the total.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={savePointWeights} className="flex flex-wrap items-end gap-3 text-sm">
            {(Object.keys(ACTIVITY_LABELS) as (keyof typeof ACTIVITY_LABELS)[]).map((k) => (
              <label key={k} className="flex flex-col gap-1">
                {ACTIVITY_LABELS[k]}
                <input
                  name={k}
                  type="number"
                  min={0}
                  max={50}
                  defaultValue={weights[k]}
                  className="h-9 w-24 rounded-md border border-line-strong bg-surface px-2 text-ink focus:border-primary-500 focus:outline-none"
                />
              </label>
            ))}
            <SubmitButton>Save</SubmitButton>
          </form>
        </CardContent>
      </Card>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Families</CardTitle>
          <CardDescription>Link brothers and sisters: each child’s login then shows the others’ classes and fees on a Family page.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 text-sm">
          <form action={linkSiblings} className="flex flex-wrap items-end gap-3">
            {(['a', 'b'] as const).map((k) => (
              <label key={k} className="flex flex-col gap-1">
                {k === 'a' ? 'Student' : 'Sibling'}
                <Select name={k} required defaultValue="">
                  <option value="" disabled>
                    Select
                  </option>
                  {sorted.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </label>
            ))}
            <SubmitButton>Link</SubmitButton>
          </form>
          {families.filter((f) => f.length > 0).map((f) => (
            <div key={f[0].familyId} className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
              {f.map((m) => (
                <form key={m.studentId} action={unlinkSibling} className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1">
                  <input type="hidden" name="studentId" value={m.studentId} />
                  <span className="text-ink">{name.get(m.studentId)}</span>
                  <button type="submit" aria-label={`Unlink ${name.get(m.studentId)}`} className="text-ink-subtle hover:text-danger">
                    ×
                  </button>
                </form>
              ))}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
