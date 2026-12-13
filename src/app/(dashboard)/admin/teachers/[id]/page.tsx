import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { financeByMonth, istMonth, lastMonths } from '@/lib/finance';
import { classesByTeacher, monthRange } from '@/lib/payouts';
import { formatRupees } from '@/lib/upi';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Fold } from '@/components/ui/fold';
import { Input, SubmitButton } from '@/components/form';
import { removeTeacher, saveTeacherSubjects } from '../actions';
import { ConfirmAction } from '@/components/confirm-action';
import { ResetPasswordButton } from '@/components/reset-password-button';
import { AltEmailsEditor } from '@/components/alt-emails-editor';
import { subjectsByTeacher } from '@/lib/teacher-subjects';
import { meetNotesToken } from '@/lib/meet-notes';
import { classReports, teacherScorecards } from '@/lib/class-reports';
import { TeacherScorecards } from '@/components/teacher-scorecards';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { adminWorkspace, liveBatch } from '@/lib/workspace';

const MONTHS = 6;

// Admin → Teachers → one teacher: classes taken and payouts month by month (IST), with the same rules
// as Teacher payouts (a class counts once it has ended, for whoever took it).
export default async function AdminTeacherPage({ params }: { params: { id: string } }) {
  const teacher = await prisma.user.findFirst({ where: { id: params.id, role: 'TEACHER' }, select: { id: true, name: true, email: true, altEmails: true, passwordHash: true } });
  if (!teacher) notFound();
  const months = lastMonths(MONTHS);
  const since = monthRange(months[0]).start;
  const [classes, payouts, rate, batches, feedback, subjects, reports] = await Promise.all([
    prisma.class.findMany({
      where: { scheduledAt: { gte: since }, batch: { workspace: adminWorkspace() }, OR: [{ takenById: teacher.id }, { takenById: null, batch: { teacherId: teacher.id } }] },
      select: { status: true, scheduledAt: true, takenById: true, batch: { select: { teacherId: true } } },
    }),
    prisma.teacherPayout.findMany({ where: { teacherId: teacher.id, month: { in: months } }, select: { teacherId: true, month: true, amount: true } }),
    prisma.teacherPayRate.findUnique({ where: { teacherId: teacher.id } }),
    prisma.batch.count({ where: { teacherId: teacher.id, ...liveBatch() } }),
    prisma.classFeedback.findMany({
      where: { createdAt: { gte: since }, class: { batch: { workspace: adminWorkspace() }, OR: [{ takenById: teacher.id }, { takenById: null, batch: { teacherId: teacher.id } }] } },
      select: { stars: true },
    }),
    subjectsByTeacher().then((m) => m.get(params.id) ?? []),
    classReports({ from: new Date(Date.now() - 30 * 864e5), workspace: adminWorkspace() }).then((rs) => rs.filter((r) => r.teacherId === params.id)),
  ]);
  const money = financeByMonth(months, [], payouts, classes, new Map(rate ? [[teacher.id, rate.perClass]] : []));
  const rows = months
    .map((ym, i) => ({ ...money[i], taken: classesByTeacher(classes.filter((c) => istMonth(c.scheduledAt) === ym)).get(teacher.id) ?? 0 }))
    .reverse();
  const label = (ym: string) => monthRange(ym).start.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', month: 'long', year: 'numeric' });
  const stars = feedback.length ? (feedback.reduce((n, f) => n + f.stars, 0) / feedback.length).toFixed(1) : null;
  const tiles = [
    { label: 'Active batches', value: String(batches) },
    { label: `Classes, ${MONTHS} months`, value: String(rows.reduce((n, r) => n + r.taken, 0)) },
    { label: 'Rate per class', value: rate ? formatRupees(rate.perClass) : 'Not set' },
    { label: 'Rating', value: stars ? `${stars} ★ (${feedback.length})` : 'No ratings' },
  ];

  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/teachers" className="text-sm font-medium text-ink-subtle hover:text-ink">
        ← Teachers
      </Link>
      <PageHeader
        title={teacher.name}
        description={teacher.email}
        action={
          <div className="flex flex-wrap items-start gap-2">
            <ResetPasswordButton userId={teacher.id} name={teacher.name} />
            <ConfirmAction
              action={removeTeacher}
              fields={{ teacherId: teacher.id }}
              label="Remove"
              question={`Remove ${teacher.name}? They can no longer log in.`}
              confirmLabel="Yes, remove"
            />
          </div>
        }
      />
      <Card>
        <CardHeader>
          <CardTitle>Emails</CardTitle>
          <CardDescription>Extra addresses get every email the main one does.</CardDescription>
        </CardHeader>
        <CardContent>
          <AltEmailsEditor userId={teacher.id} mainEmail={teacher.email} altEmails={teacher.altEmails} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Subjects</CardTitle>
          <CardDescription>What this teacher teaches. Availability can then find a free teacher for a subject.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={saveTeacherSubjects} className="flex flex-wrap items-end gap-3 text-sm">
            <input type="hidden" name="teacherId" value={teacher.id} />
            <Input name="subjects" maxLength={400} defaultValue={subjects.join(', ')} placeholder="e.g. Maths, Physics, JEE" className="min-w-60 flex-1" />
            <SubmitButton>Save</SubmitButton>
          </form>
        </CardContent>
      </Card>
      {reports.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Class quality, last 30 days</CardTitle>
            <CardDescription>From this teacher&rsquo;s AI class reports; each class is on Class reports.</CardDescription>
          </CardHeader>
          <CardContent>
            <TeacherScorecards cards={teacherScorecards(reports)} links={false} />
          </CardContent>
        </Card>
      )}
      <Fold title="Meet notes token" description={<>Paste it into the teacher’s AlmaED Meet notes extension (download on Teacher → Classes) so their voice in class gets an AI report. Keep it private; a password reset turns it off.</>}>
        <input readOnly value={meetNotesToken(teacher.id, teacher.passwordHash)} className="h-9 w-full rounded border border-line bg-canvas px-2 font-mono text-xs text-ink" />
      </Fold>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <Card key={t.label}>
            <CardContent className="pt-4">
              <p className="text-xs text-ink-subtle">{t.label}</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-ink">{t.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardContent className="overflow-x-auto pt-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Month</TableHead>
                <TableHead className="text-right">Classes taken</TableHead>
                <TableHead className="text-right">Paid</TableHead>
                <TableHead className="text-right">Due</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.ym}>
                  <TableCell>{label(r.ym)}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.taken}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatRupees(r.paidOut)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatRupees(r.due)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="mt-3 text-xs text-ink-subtle">
            Paid is what you marked on <Link href="/admin/payouts" className="text-primary-600 hover:underline">Teacher payouts</Link>; due is classes taken × rate for months not yet marked paid.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
