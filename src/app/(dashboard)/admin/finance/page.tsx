import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { financeByMonth, lastMonths } from '@/lib/finance';
import { monthRange } from '@/lib/payouts';
import { formatRupees } from '@/lib/upi';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { adminWorkspace, liveBatch } from '@/lib/workspace';

const MONTHS = 6;
const label = (ym: string) => monthRange(ym).start.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', month: 'short', year: 'numeric' });

type Series = { key: string; name: string; bar: string };
type Row = Record<string, number | string>;

/** Bars per month for two series, on one scale, with the amounts on hover and in the table below. */
function MonthBars({ rows, series }: { rows: Row[]; series: [Series, Series] }) {
  const max = Math.max(1, ...rows.flatMap((r) => series.map((s) => Number(r[s.key]))));
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-4 text-xs text-ink-muted">
        {series.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-sm ${s.bar}`} aria-hidden />
            {s.name}
          </span>
        ))}
      </div>
      <div className="flex h-40 items-end gap-2 border-b border-line">
        {rows.map((r) => (
          <div key={String(r.ym)} className="flex h-full min-w-0 flex-1 items-end justify-center gap-0.5">
            {series.map((s) => {
              const n = Number(r[s.key]);
              return (
                <div
                  key={s.key}
                  title={`${label(String(r.ym))} · ${s.name}: ${formatRupees(n)}`}
                  className={`w-full max-w-6 rounded-t ${s.bar}`}
                  style={{ height: `${(n / max) * 100}%`, minHeight: n ? 2 : 0 }}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="flex gap-2 text-center text-[11px] text-ink-subtle">
        {rows.map((r) => (
          <span key={String(r.ym)} className="min-w-0 flex-1 truncate">
            {label(String(r.ym)).split(' ')[0]}
          </span>
        ))}
      </div>
    </div>
  );
}

// Admin → Finance: fees and teacher payouts over the last months, from Payments and Teacher payouts.
export default async function AdminFinancePage() {
  const months = lastMonths(MONTHS);
  const since = monthRange(months[0]).start;
  const [payments, payouts, classes, rates] = await Promise.all([
    prisma.payment.findMany({ where: { createdAt: { gte: since }, status: { in: ['PAID', 'PENDING'] } }, select: { amount: true, status: true, createdAt: true } }),
    prisma.teacherPayout.findMany({ where: { month: { in: months } }, select: { teacherId: true, month: true, amount: true } }),
    prisma.class.findMany({ where: { scheduledAt: { gte: since }, batch: { workspace: adminWorkspace() } }, select: { status: true, scheduledAt: true, takenById: true, batch: { select: { teacherId: true } } } }),
    prisma.teacherPayRate.findMany(),
  ]);
  const rows = financeByMonth(
    months,
    payments.map((p) => ({ ...p, amount: Number(p.amount) })),
    payouts,
    classes,
    new Map(rates.map((r) => [r.teacherId, r.perClass])),
  );
  const newest = [...rows].reverse();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Finance" description={`Fees and teacher payouts, month by month (IST), for the last ${MONTHS} months.`} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Fee collections</CardTitle>
            <CardDescription>
              By the month the fee was requested. <Link href="/admin/payments" className="text-primary-600 hover:underline">Payments</Link>
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <MonthBars rows={rows} series={[{ key: 'collected', name: 'Collected', bar: 'bg-primary-600' }, { key: 'pending', name: 'Pending', bar: 'bg-accent-bright' }]} />
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Month</TableHead>
                  <TableHead className="text-right">Collected</TableHead>
                  <TableHead className="text-right">Pending</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {newest.map((r) => (
                  <TableRow key={r.ym}>
                    <TableCell>{label(r.ym)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatRupees(r.collected)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatRupees(r.pending)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Teacher payouts</CardTitle>
            <CardDescription>
              Paid, or still due (classes taken × rate). <Link href="/admin/payouts" className="text-primary-600 hover:underline">Teacher payouts</Link>
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <MonthBars rows={rows} series={[{ key: 'paidOut', name: 'Paid', bar: 'bg-primary-600' }, { key: 'due', name: 'Due', bar: 'bg-accent-bright' }]} />
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Month</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead className="text-right">Due</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {newest.map((r) => (
                  <TableRow key={r.ym}>
                    <TableCell>{label(r.ym)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatRupees(r.paidOut)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatRupees(r.due)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
