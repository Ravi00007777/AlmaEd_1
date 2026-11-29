import Link from 'next/link';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { CheckIcon, CreditCardIcon } from '@/components/ui/icons';
import { CopyButton } from '@/components/copy-button';
import { SubmitButton } from '@/components/form';
import { formatIstDay } from '@/lib/ist';
import { formatRupees, getUpiId, upiPayLink } from '@/lib/upi';
import { markIPaid, payOnline } from './actions';
import { razorpayOn } from '@/lib/razorpay';
import { creditBalances, LOW_CREDITS } from '@/lib/credits';
import { CreditHistory } from '@/components/credit-history';

// The parent's view of what AlmaEd has asked them to pay: pay by UPI, tap "I've paid", and
// admin marks it received (green). Teachers never see payments.
const ONLINE: Record<string, string> = {
  paid: 'Thank you: your payment went through and is marked received.',
  'not-paid': 'The online payment was not completed. You can try again, or pay by UPI.',
  failed: 'Online payment is not available right now. Please pay by UPI, or try again later.',
};

export default async function StudentPaymentsPage({ searchParams }: { searchParams: { online?: string } }) {
  const session = await auth();
  const [payments, upiId, credits] = await Promise.all([
    prisma.payment.findMany({ where: { studentId: session!.user.id }, include: { discount: true, dueDate: true }, orderBy: { createdAt: 'desc' } }),
    getUpiId(),
    creditBalances([session!.user.id]).then((m) => m.get(session!.user.id)),
  ]);
  const due = payments.filter((p) => p.status === 'PENDING');
  const received = payments.filter((p) => p.status === 'PAID');

  return (
    <div className="max-w-2xl">
      <PageHeader title="Fees" description="Pay by UPI, then tap “I’ve paid”. We confirm once the money arrives." />
      {searchParams.online && ONLINE[searchParams.online] && (
        <p className={`mb-4 rounded-md px-3 py-2 text-sm ${searchParams.online === 'paid' ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning'}`}>{ONLINE[searchParams.online]}</p>
      )}
      {credits && (
        <Card className="mb-4">
          <CardContent className="flex items-center justify-between gap-3 pt-5 text-sm">
            <span className="text-ink">
              Classes left in your pack: <span className="font-semibold tabular-nums">{Math.max(credits.left, 0)}</span>
              <span className="text-ink-subtle"> · {credits.used} of {credits.bought} used</span>
            </span>
            {credits.left <= LOW_CREDITS && <Badge variant="warning">Time to renew</Badge>}
          </CardContent>
          <CardContent className="pt-0">
            <CreditHistory studentId={session!.user.id} />
          </CardContent>
        </Card>
      )}

      {payments.length === 0 ? (
        <Card>
          <div className="p-5">
            <EmptyState icon={<CreditCardIcon className="h-8 w-8" />} title="Nothing to pay" description="Payments AlmaEd asks for will appear here." />
          </div>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {due.map((p) => {
            const amount = Number(p.amount);
            return (
              <Card key={p.id}>
                <CardContent className="flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-subtle">Due</p>
                      <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{formatRupees(amount)}</p>
                      {p.discount && (
                        <p className="text-sm text-success">
                          {p.discount.label} off <span className="text-ink-subtle line-through">{formatRupees(Number(p.discount.original))}</span>
                          {p.discount.reason && ` · ${p.discount.reason}`}
                        </p>
                      )}
                      <p className="mt-0.5 text-sm text-ink-subtle">
                        {p.note ? `${p.note} · ` : ''}Requested {formatIstDay(p.createdAt)}
                      </p>
                      {p.dueDate && <p className="text-sm font-medium text-ink">Due by {formatIstDay(p.dueDate.dueAt)}</p>}
                    </div>
                    {p.parentPaidAt ? <Badge variant="info">Checking</Badge> : <Badge variant="warning">Pending</Badge>}
                  </div>

                  {p.parentPaidAt ? (
                    <p className="rounded-md bg-info-soft px-3 py-2 text-sm text-info">
                      You told us you paid on {formatIstDay(p.parentPaidAt)}
                      {p.parentReference && ` (ref ${p.parentReference})`}. We’ll mark it received once we see it.
                    </p>
                  ) : (
                    <>
                      {razorpayOn() && (
                        <form action={payOnline} className="flex flex-col gap-1 border-t border-line pt-4">
                          <input type="hidden" name="paymentId" value={p.id} />
                          <div>
                            <SubmitButton>Pay {formatRupees(amount)} online</SubmitButton>
                          </div>
                          <p className="text-xs text-ink-subtle">Card, UPI or netbanking on Razorpay&rsquo;s secure page; it shows here as received straight away.</p>
                        </form>
                      )}
                      {upiId ? (
                        <div className="flex flex-col gap-3 border-t border-line pt-4">
                          <div className="flex flex-wrap items-center gap-2 text-sm">
                            <span className="text-ink-subtle">Pay to UPI ID</span>
                            <span className="font-medium text-ink">{upiId}</span>
                            <CopyButton value={upiId} />
                          </div>
                          {/* Opens GPay, PhonePe, Paytm etc. with the amount filled in; on a computer, use the UPI ID. */}
                          <a href={upiPayLink(upiId, amount, p.note ?? 'AlmaEd fees')} className={buttonVariants({ className: 'self-start' })}>
                            Pay {formatRupees(amount)} with UPI app
                          </a>
                          <p className="text-xs text-ink-subtle">The button works on a phone with a UPI app. On a computer, pay to the UPI ID above from your phone.</p>
                        </div>
                      ) : (
                        <p className="border-t border-line pt-4 text-sm text-ink-subtle">Payment details will appear here soon. Please contact AlmaEd if you need them now.</p>
                      )}
                      <form action={markIPaid} className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
                        <input type="hidden" name="paymentId" value={p.id} />
                        <input
                          name="reference"
                          placeholder="UPI reference (optional)"
                          aria-label="UPI reference (optional)"
                          maxLength={100}
                          className="h-9 min-w-[12rem] flex-1 rounded-md border border-line-strong bg-surface px-3 text-sm text-ink placeholder:text-ink-subtle focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/25"
                        />
                        <button type="submit" className={buttonVariants({ variant: 'secondary' })}>
                          I’ve paid
                        </button>
                      </form>
                    </>
                  )}
                </CardContent>
              </Card>
            );
          })}

          {received.length > 0 && (
            <Card>
              <CardContent>
                <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.06em] text-ink-subtle">Received</p>
                <ul className="flex flex-col divide-y divide-line">
                  {received.map((p) => (
                    <li key={p.id} className="flex items-center gap-3 py-2.5 text-sm">
                      <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-success-soft text-success">
                        <CheckIcon className="h-3.5 w-3.5" />
                      </span>
                      <span className="font-medium tabular-nums text-ink">{formatRupees(Number(p.amount))}</span>
                      <span className="min-w-0 flex-1 truncate text-ink-subtle">{p.note ?? ''}</span>
                      <Badge variant="success">Received</Badge>
                      <Link href={`/student/payments/${p.id}`} className="text-xs font-medium text-primary-600 hover:underline">
                        Receipt
                      </Link>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
