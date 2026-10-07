import { prisma } from '@/lib/prisma';
import { getInactiveUserIds } from '@/lib/user-status';
import { NewPaymentForm } from './new-payment-form';
import { markPaymentStatus } from './actions';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table';
import { EmptyState } from '@/components/ui/empty-state';
import { PaymentStatusBadge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { CreditCardIcon } from '@/components/ui/icons';
import { formatIstDay } from '@/lib/ist';

export default async function PaymentsPage() {
  const [payments, allStudents, allTeachers] = await Promise.all([
    prisma.payment.findMany({
      orderBy: { createdAt: 'desc' },
      include: { student: true, teacher: true },
    }),
    prisma.user.findMany({ where: { role: 'STUDENT' }, orderBy: { name: 'asc' } }),
    prisma.user.findMany({ where: { role: 'TEACHER' }, orderBy: { name: 'asc' } }),
  ]);

  // Payment history keeps showing removed users normally (untouched) —
  // only the "record a new payment" dropdowns exclude them.
  const inactiveIds = await getInactiveUserIds([...allStudents, ...allTeachers].map((u) => u.id));
  const students = allStudents.filter((s) => !inactiveIds.has(s.id));
  const teachers = allTeachers.filter((t) => !inactiveIds.has(t.id));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <PageHeader title="Payments" description="Tracked here only: money is paid outside the app." />
        <Card>
          <CardHeader>
            <CardTitle>Record a payment</CardTitle>
          </CardHeader>
          <CardContent>
            <NewPaymentForm students={students} teachers={teachers} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            History <span className="font-normal text-ink-subtle">({payments.filter((p) => p.status === 'PENDING').length} pending)</span>
          </CardTitle>
        </CardHeader>
        <div className="p-4 sm:p-6">
          {payments.length === 0 ? (
            <EmptyState icon={<CreditCardIcon className="h-8 w-8" />} title="No payments recorded yet" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Recorded</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Teacher</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Note</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((payment) => (
                  <TableRow key={payment.id}>
                    <TableCell className="whitespace-nowrap">{formatIstDay(payment.createdAt)}</TableCell>
                    <TableCell className="font-medium text-ink">{payment.student.name}</TableCell>
                    <TableCell>{payment.teacher.name}</TableCell>
                    <TableCell className="text-right tabular-nums text-ink">
                      {Number(payment.amount).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                    </TableCell>
                    <TableCell>
                      <PaymentStatusBadge status={payment.status} />
                    </TableCell>
                    <TableCell>{payment.note ?? '—'}</TableCell>
                    <TableCell>
                      <form action={markPaymentStatus}>
                        <input type="hidden" name="paymentId" value={payment.id} />
                        <input
                          type="hidden"
                          name="status"
                          value={payment.status === 'PAID' ? 'PENDING' : 'PAID'}
                        />
                        <button type="submit" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                          Mark {payment.status === 'PAID' ? 'pending' : 'paid'}
                        </button>
                      </form>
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
