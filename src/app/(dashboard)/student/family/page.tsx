import Link from 'next/link';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { siblingIds } from '@/lib/family';
import { formatIstDay } from '@/lib/ist';
import { formatRupees, getUpiId, upiPayLink } from '@/lib/upi';
import { markIPaid } from '../payments/actions';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ClassRow } from '@/components/class-row';
import { timeZonesOf } from '@/lib/time-zone';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';

// For parents with more than one child at AlmaEd: the other children's next classes and fees,
// from any one child's login. Admin links siblings on the Students page.
export default async function StudentFamilyPage() {
  const session = await auth();
  const ids = await siblingIds(session!.user.id);
  const tz = (await timeZonesOf([session!.user.id])).get(session!.user.id);
  const [siblings, upiId] = await Promise.all([
    prisma.user.findMany({
      where: { id: { in: ids }, isActive: true },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        batchMemberships: {
          where: { batch: { archivedAt: null } },
          select: {
            batch: {
              select: {
                name: true,
                meetLink: true,
                classes: { where: { status: 'SCHEDULED', scheduledAt: { gte: new Date() } }, orderBy: { scheduledAt: 'asc' }, take: 2, include: { location: true } },
              },
            },
          },
        },
        paymentsAsStudent: { where: { status: 'PENDING' }, include: { dueDate: true }, orderBy: { createdAt: 'asc' } },
      },
    }),
    getUpiId(),
  ]);

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <PageHeader title="Family" description="Your other children at AlmaEd: their next classes and fees. Times are in IST." />
      {siblings.length === 0 && <p className="text-sm text-ink-subtle">No other children are linked to this account. Ask AlmaEd to link them.</p>}
      {siblings.map((s) => (
        <Card key={s.id}>
          <CardHeader>
            <CardTitle>{s.name}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {s.batchMemberships.map(({ batch }) => (
              <div key={batch.name}>
                <p className="text-sm font-medium text-ink">{batch.name}</p>
                {batch.classes.length === 0 ? (
                  <p className="text-sm text-ink-subtle">No upcoming classes scheduled.</p>
                ) : (
                  <ul className="flex flex-col divide-y divide-line">
                    {batch.classes.map((cls) => (
                      <ClassRow key={cls.id} cls={cls} batchMeetLink={batch.meetLink} place={cls.location?.address} tz={tz} />
                    ))}
                  </ul>
                )}
              </div>
            ))}
            {s.paymentsAsStudent.map((p) => (
              <div key={p.id} className="flex flex-col gap-2 border-t border-line pt-3 text-sm">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold tabular-nums text-ink">{formatRupees(Number(p.amount))}</span>
                  <span className="text-ink-subtle">
                    {p.note ? `${p.note} · ` : ''}
                    {p.dueDate ? `due by ${formatIstDay(p.dueDate.dueAt)}` : `requested ${formatIstDay(p.createdAt)}`}
                  </span>
                  {p.parentPaidAt ? <Badge variant="info">Checking</Badge> : <Badge variant="warning">Pending</Badge>}
                </p>
                {!p.parentPaidAt && (
                  <form action={markIPaid} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="paymentId" value={p.id} />
                    {upiId && (
                      <a href={upiPayLink(upiId, Number(p.amount), p.note ?? 'AlmaEd fees')} className={buttonVariants({ size: 'sm' })}>
                        Pay with UPI app
                      </a>
                    )}
                    <input
                      name="reference"
                      placeholder="UPI reference (optional)"
                      aria-label="UPI reference (optional)"
                      maxLength={100}
                      className="h-9 min-w-[10rem] flex-1 rounded-md border border-line-strong bg-surface px-3 text-sm text-ink placeholder:text-ink-subtle focus:border-primary-500 focus:outline-none"
                    />
                    <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
                      I’ve paid
                    </button>
                  </form>
                )}
              </div>
            ))}
            {upiId && s.paymentsAsStudent.some((p) => !p.parentPaidAt) && <p className="text-xs text-ink-subtle">UPI ID: {upiId}. Receipts are on {s.name.split(' ')[0]}’s own Fees page.</p>}
          </CardContent>
        </Card>
      ))}
      <Link href="/student" className="text-sm font-medium text-primary-600 hover:underline">
        Back to my classes
      </Link>
    </div>
  );
}
