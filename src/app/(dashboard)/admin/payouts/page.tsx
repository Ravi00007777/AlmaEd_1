import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { classesByTeacher, monthRange } from '@/lib/payouts';
import { formatRupees } from '@/lib/upi';
import { formatIstDay } from '@/lib/ist';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/form';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { ConfirmAction } from '@/components/confirm-action';
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/ui/icons';
import { markPayoutPaid, setPayRate } from './actions';
import { adminWorkspace, liveBatch } from '@/lib/workspace';

const shift = (ym: string, by: number) => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};

// What each teacher earned in a month: classes they took (ended, not cancelled) × their rate.
// Paying happens outside the app (UPI / bank); admin marks the month paid here.
export default async function AdminPayoutsPage({ searchParams }: { searchParams: { month?: string } }) {
  const { ym, start, end } = monthRange(searchParams.month);
  const [teachers, rates, classes, payouts] = await Promise.all([
    prisma.user.findMany({ where: { role: 'TEACHER' }, select: { id: true, name: true, isActive: true }, orderBy: { name: 'asc' } }),
    prisma.teacherPayRate.findMany(),
    prisma.class.findMany({
      where: { scheduledAt: { gte: start, lt: end }, batch: { workspace: adminWorkspace() } },
      select: { status: true, scheduledAt: true, takenById: true, batch: { select: { teacherId: true } }, _count: { select: { attendance: true } } },
    }),
    prisma.teacherPayout.findMany({ where: { month: ym } }),
  ]);
  const rateOf = new Map(rates.map((r) => [r.teacherId, r.perClass]));
  const counts = classesByTeacher(classes);
  // Ended classes nobody marked attendance for: check they really happened before paying.
  const unmarked = classesByTeacher(classes.filter((c) => c._count.attendance === 0));
  const paidOf = new Map(payouts.map((p) => [p.teacherId, p]));
  const rows = teachers.filter((t) => t.isActive || counts.has(t.id) || paidOf.has(t.id));
  const monthLabel = start.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', month: 'long', year: 'numeric' });
  const total = rows.reduce((sum, t) => sum + (paidOf.get(t.id)?.amount ?? (counts.get(t.id) ?? 0) * (rateOf.get(t.id) ?? 0)), 0);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Teacher payouts" description="Classes each teacher took in the month × their per-class rate. Pay them outside the app, then mark the month paid here." />

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>{monthLabel}</CardTitle>
            <CardDescription>Total {formatRupees(total)}. A class counts once it has ended; one taken for someone else counts for the one who took it. “No attendance” classes may not have happened: cancel them on the batch page if so.</CardDescription>
          </div>
          <div className="flex gap-2">
            <Link href={`?month=${shift(ym, -1)}`} aria-label="Previous month" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
              <ChevronLeftIcon className="h-4 w-4" />
            </Link>
            <Link href={`?month=${shift(ym, 1)}`} aria-label="Next month" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
              <ChevronRightIcon className="h-4 w-4" />
            </Link>
          </div>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Teacher</TableHead>
                <TableHead>Classes</TableHead>
                <TableHead>Rate per class (₹)</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((t) => {
                const paid = paidOf.get(t.id);
                const rate = rateOf.get(t.id);
                const count = counts.get(t.id) ?? 0;
                return (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium">{t.name}</TableCell>
                    <TableCell className="tabular-nums">
                      {paid ? paid.classes : count}
                      {!paid && unmarked.get(t.id) ? <span className="ml-2 text-xs text-warning">{unmarked.get(t.id)} no attendance</span> : null}
                    </TableCell>
                    <TableCell>
                      <form action={setPayRate} className="flex items-center gap-2">
                        <input type="hidden" name="teacherId" value={t.id} />
                        <Input type="number" name="perClass" min={0} max={100000} required defaultValue={rate ?? ''} className="w-24" aria-label={`Rate per class for ${t.name}`} />
                        <button type="submit" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                          Save
                        </button>
                      </form>
                    </TableCell>
                    <TableCell className="tabular-nums">{paid ? formatRupees(paid.amount) : rate === undefined ? '—' : formatRupees(count * rate)}</TableCell>
                    <TableCell>
                      {paid ? (
                        <Badge variant="success">Paid {formatIstDay(paid.paidAt)}</Badge>
                      ) : rate === undefined ? (
                        <span className="text-xs text-ink-subtle">Set a rate first</span>
                      ) : (
                        <ConfirmAction
                          action={markPayoutPaid}
                          fields={{ teacherId: t.id, month: ym }}
                          label="Mark paid"
                          question={`Mark ${formatRupees(count * rate)} to ${t.name} as paid?`}
                          confirmLabel="Yes, paid"
                        />
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
