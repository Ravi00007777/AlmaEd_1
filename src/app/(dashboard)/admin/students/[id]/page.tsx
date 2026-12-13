import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { removeStudent } from '../actions';
import { ParentPhoneForm } from '../parent-phone-form';
import { saveStudentNote } from '@/lib/student-note-actions';
import { ConfirmAction } from '@/components/confirm-action';
import { ResetPasswordButton } from '@/components/reset-password-button';
import { AltEmailsEditor } from '@/components/alt-emails-editor';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SubmitButton } from '@/components/form';
import { liveBatch } from '@/lib/workspace';

// Admin → Students → one student. The list keeps one line a student; what admin edits lives here:
// emails, the parent's number, the private note, and the account actions.
export default async function AdminStudentPage({ params }: { params: { id: string } }) {
  const student = await prisma.user.findFirst({
    where: { id: params.id, role: 'STUDENT' },
    include: { details: true, batchMemberships: { where: { batch: liveBatch() }, select: { batch: { select: { id: true, name: true } } } } },
  });
  if (!student) notFound();
  const note = await prisma.studentNote.findUnique({ where: { studentId: student.id } });
  const d = student.details;
  const facts = [
    ['WhatsApp', student.phone],
    ['Tag', student.waTag && `#${student.waTag}`],
    ['Grade', d?.grade],
    ['Board', d?.board],
    ['School', d?.school],
    ['Parent', d?.parentName],
  ] as const;

  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/students" className="text-sm font-medium text-ink-subtle hover:text-ink">
        ← Students
      </Link>
      <PageHeader
        title={student.name}
        description={student.email}
        action={
          <div className="flex flex-wrap items-start gap-2">
            <ResetPasswordButton userId={student.id} name={student.name} />
            <ConfirmAction
              action={removeStudent}
              fields={{ studentId: student.id }}
              label="Remove"
              question={`Remove ${student.name}? They can no longer log in.`}
              confirmLabel="Yes, remove"
            />
          </div>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt className="font-medium text-ink">{k}</dt>
                <dd className="mt-0.5 text-ink-muted">{v || '—'}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Emails</CardTitle>
            <CardDescription>Extra addresses get every email the main one does.</CardDescription>
          </CardHeader>
          <CardContent>
            <AltEmailsEditor userId={student.id} mainEmail={student.email} altEmails={student.altEmails} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Parent&rsquo;s WhatsApp</CardTitle>
            <CardDescription>They join the student&rsquo;s group to follow along. Empty + Save removes it.</CardDescription>
          </CardHeader>
          <CardContent>
            <ParentPhoneForm key={student.parentPhone ?? ''} studentId={student.id} parentPhone={student.parentPhone} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Private note</CardTitle>
          <CardDescription>Only admins see this.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={saveStudentNote} className="flex flex-col items-start gap-3">
            <input type="hidden" name="studentId" value={student.id} />
            <textarea
              name="body"
              maxLength={2000}
              defaultValue={note?.body ?? ''}
              aria-label={`Private note on ${student.name}`}
              className="min-h-24 self-stretch rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-primary-500 focus:outline-none"
            />
            <SubmitButton>Save note</SubmitButton>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Batches</CardTitle>
        </CardHeader>
        <CardContent>
          {student.batchMemberships.length === 0 ? (
            <p className="text-sm text-ink-subtle">Not in a batch yet.</p>
          ) : (
            <ul className="flex flex-wrap gap-2 text-sm">
              {student.batchMemberships.map(({ batch }) => (
                <li key={batch.id}>
                  <Link href={`/admin/batches/${batch.id}`} className="inline-flex rounded-full border border-line px-3 py-1 text-ink hover:border-primary-300 hover:text-primary-700">
                    {batch.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
