import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getInactiveUserIds } from '@/lib/user-status';
import { NewPaymentForm } from './new-payment-form';
import { markPaymentStatus } from './actions';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table';
import { EmptyState } from '@/components/ui/empty-state';
import { Badge, PaymentStatusBadge } from '@/components/ui/badge';
import { formatRupees, getUpiId } from '@/lib/upi';
import { UpiIdForm } from './upi-id-form';
import { setReceiptDetails } from './actions';
import { getReceiptDetails } from '@/lib/receipt-details';
import { Field, Input, SubmitButton } from '@/components/form';
import { SendLinkForm } from './send-link-form';
import { buttonVariants } from '@/components/ui/button';
import { CreditCardIcon } from '@/components/ui/icons';
import { formatIstDay } from '@/lib/ist';

export default async function PaymentsPage() {
  const [payments, allStudents, allTeachers, upiId] = await Promise.all([
    prisma.payment.findMany({
      orderBy: { createdAt: 'desc' },
      include: { student: { select: { name: true, email: true, altEmails: true, parentPhone: true } }, teacher: true, discount: true, dueDate: true },
    }),
    prisma.user.findMany({ where: { role: 'STUDENT' }, orderBy: { name: 'asc' } }),
    prisma.user.findMany({ where: { role: 'TEACHER' }, orderBy: { name: 'asc' } }),
    getUpiId(),
  ]);
  const receipt = await getReceiptDetails();

  // Payment history keeps showing removed users normally (untouched) —
  // only the "record a new payment" dropdowns exclude them.
  const inactiveIds = await getInactiveUserIds([...allStudents, ...allTeachers].map((u) => u.id));
  const students = allStudents.filter((s) => !inactiveIds.has(s.id));
  const teachers = allTeachers.filter((t) => !inactiveIds.has(t.id));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <PageHeader title="Payments" description="Parents pay by UPI outside the app, then you mark the payment received here." />
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>UPI ID shown to parents</CardTitle>
            <CardDescription>On their Fees page and in every payment email, with a button that opens their UPI app.</CardDescription>
          </CardHeader>
          <CardContent>
            <UpiIdForm upiId={upiId} />
          </CardContent>
        </Card>
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>On every fee receipt</CardTitle>
            <CardDescription>Printed on the receipts parents open from their Fees page. Leave a box empty to leave it off.</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={setReceiptDetails} className="grid gap-3 sm:grid-cols-2">
              <Field label="Address">
                <Input name="address" maxLength={300} defaultValue={receipt.address} />
              </Field>
              <Field label="GSTIN (15 characters, if registered)">
                <Input name="gstin" maxLength={15} defaultValue={receipt.gstin} />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Footer note (e.g. refund terms)">
                  <Input name="footer" maxLength={500} defaultValue={receipt.footer} />
                </Field>
              </div>
              <div>
                <SubmitButton>Save</SubmitButton>
              </div>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Request a payment</CardTitle>
            <CardDescription>The parent is emailed the amount and how to pay, and it appears on their Fees page. Send it again from the row below.</CardDescription>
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
                  <TableRow key={payment.id} className={payment.status === 'PAID' ? 'bg-success-soft/50' : undefined}>
                    <TableCell className="whitespace-nowrap">{formatIstDay(payment.createdAt)}</TableCell>
                    {/* The family's contact details, as on the student's account (who the payment link goes to), on hover. */}
                    <TableCell
                      className="font-medium text-ink"
                      title={[...[payment.student.email, ...payment.student.altEmails], payment.student.parentPhone && `Parent WhatsApp: ${payment.student.parentPhone}`].filter(Boolean).join('\n')}
                    >
                      {payment.student.name}
                    </TableCell>
                    <TableCell>{payment.teacher.name}</TableCell>
                    <TableCell
                      className="text-right tabular-nums text-ink"
                      title={payment.discount ? `${payment.discount.label} off ${formatRupees(Number(payment.discount.original))}` : undefined}
                    >
                      {formatRupees(Number(payment.amount))}
                      {payment.discount && <span className="text-ink-subtle">*</span>}
                    </TableCell>
                    <TableCell>
                      {payment.status === 'PENDING' && payment.parentPaidAt ? (
                        // The parent says they paid: admin checks the UPI app, then marks it received.
                        <Badge variant="info" title={`${formatIstDay(payment.parentPaidAt)}${payment.parentReference ? ` · Ref ${payment.parentReference}` : ''}`}>
                          Parent says paid
                        </Badge>
                      ) : (
                        <PaymentStatusBadge status={payment.status} />
                      )}
                    </TableCell>
                    <TableCell className="max-w-[16rem] truncate" title={payment.note ?? undefined}>
                      {payment.note ?? '—'}
                      {payment.dueDate && <span className="text-ink-subtle"> · Due {formatIstDay(payment.dueDate.dueAt)}</span>}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-start justify-end gap-2">
                        {payment.status === 'PAID' && (
                          <Link href={`/admin/payments/${payment.id}`} className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                            Receipt
                          </Link>
                        )}
                        {payment.status === 'PENDING' && (
                          <details>
                            <summary className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'cursor-pointer list-none [&::-webkit-details-marker]:hidden' })}>Send link</summary>
                            <div className="mt-2">
                              <SendLinkForm paymentId={payment.id} emails={[payment.student.email, ...payment.student.altEmails]} />
                            </div>
                          </details>
                        )}
                        <form action={markPaymentStatus}>
                          <input type="hidden" name="paymentId" value={payment.id} />
                          <input
                            type="hidden"
                            name="status"
                            value={payment.status === 'PAID' ? 'PENDING' : 'PAID'}
                          />
                          <button
                            type="submit"
                            className={buttonVariants({ variant: payment.status === 'PAID' ? 'ghost' : 'outline', size: 'sm', className: 'whitespace-nowrap' })}
                          >
                            {payment.status === 'PAID' ? 'Mark pending' : 'Mark received'}
                          </button>
                        </form>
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
