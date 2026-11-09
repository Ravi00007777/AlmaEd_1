import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table';
import { EmptyState } from '@/components/ui/empty-state';
import { BookOpenIcon } from '@/components/ui/icons';
import { formatIstDay } from '@/lib/ist';
import { PLANS, planById, planLabel } from '@/config/pricing';
import { EnrollmentForm } from './form';
import { renewalDue, unusedValue } from '@/lib/requests';

// Admin → Enrollments: the plans families have bought by UPI. Admin creates one once a payment is
// received (Payments marks it paid); classes remaining count down from Phase 2's attendance.
export default async function EnrollmentsPage() {
  const [enrollments, students, payments] = await Promise.all([
    prisma.enrollment.findMany({ orderBy: { createdAt: 'desc' }, take: 300 }),
    prisma.user.findMany({ where: { role: 'STUDENT', isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.payment.findMany({ where: { status: 'PAID' }, select: { id: true, studentId: true, amount: true, note: true, updatedAt: true }, orderBy: { updatedAt: 'desc' }, take: 500 }),
  ]);
  const name = new Map(students.map((s) => [s.id, s.name]));
  const used = new Set(enrollments.map((e) => e.paymentId));
  const paid = new Map(payments.map((p) => [p.id, Number(p.amount)]));
  const amount = new Map(payments.map((p) => [p.id, `₹${Number(p.amount).toLocaleString('en-IN')}`]));
  const now = new Date();
  // Each student's latest plan that is still running and nearly used up or ending soon.
  const latest = new Map<string, (typeof enrollments)[number]>();
  for (const e of enrollments) if (!latest.has(e.studentId)) latest.set(e.studentId, e);
  const due = [...latest.values()].filter((e) => e.endsAt > now && renewalDue(e, now));
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Enrollments"
        description="Plans families have bought. Payments are by UPI: mark the payment received on Payments, then create the enrollment here. Unused value = classes left × what one class cost, before the refund policy's deductions (policy TODO)."
      />
      <Card>
        <CardHeader>
          <CardTitle>New enrollment</CardTitle>
          <CardDescription>Picking a plan fills in its classes when the price list has them (src/config/pricing.ts); otherwise type the number.</CardDescription>
        </CardHeader>
        <CardContent>
          <EnrollmentForm
            students={students}
            plans={PLANS.map((p) => ({ id: p.id, label: planLabel(p), classes: p.classes }))}
            payments={payments
              .filter((p) => !used.has(p.id))
              .map((p) => ({ id: p.id, studentId: p.studentId, label: `₹${Number(p.amount).toLocaleString('en-IN')} · ${formatIstDay(p.updatedAt)}${p.note ? ` · ${p.note}` : ''}` }))}
            today={today}
          />
        </CardContent>
      </Card>
      {due.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Renewals due</CardTitle>
            <CardDescription>Plans with 2 or fewer classes left, or ending within 14 days.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col divide-y divide-line text-sm">
              {due.map((e) => (
                <li key={e.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <span className="font-medium">{name.get(e.studentId) ?? 'Removed student'}</span>
                  <span className="text-ink-muted">
                    {e.classesRemaining} class{e.classesRemaining === 1 ? '' : 'es'} left · ends {formatIstDay(e.endsAt)}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
      <Card>
        <div className="p-4 sm:p-6">
          {enrollments.length === 0 ? (
            <EmptyState icon={<BookOpenIcon className="h-8 w-8" />} title="No enrollments yet" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Classes left</TableHead>
                  <TableHead>Runs</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Unused value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {enrollments.map((e) => {
                  const plan = planById(e.planId);
                  return (
                    <TableRow key={e.id}>
                      <TableCell className="font-medium">{name.get(e.studentId) ?? 'Removed student'}</TableCell>
                      <TableCell className="text-sm">
                        {plan ? planLabel(plan) : e.planId}
                        {e.note && <span className="block text-xs text-ink-subtle">{e.note}</span>}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {e.classesRemaining} of {e.classesPurchased}
                      </TableCell>
                      <TableCell className="text-sm">
                        {formatIstDay(e.startsAt)} – {formatIstDay(e.endsAt)}
                      </TableCell>
                      <TableCell className="text-sm">{(e.paymentId && amount.get(e.paymentId)) ?? '—'}</TableCell>
                      {/* For a refund: classes left at what one class cost, before the refund policy's deductions. */}
                      <TableCell className="text-sm tabular-nums">
                        {e.paymentId && paid.has(e.paymentId) ? `₹${unusedValue(paid.get(e.paymentId)!, e.classesPurchased, e.classesRemaining).toLocaleString('en-IN')}` : '—'}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </div>
      </Card>
    </div>
  );
}
