import { prisma } from '@/lib/prisma';
import { creditBalances, LOW_CREDITS } from '@/lib/credits';
import { formatRupees } from '@/lib/upi';
import { formatIstDayLabel, istYmd } from '@/lib/ist';
import { PageHeader } from '@/components/ui/page-header';
import { AreaCard, AreaRow, AreaStat } from '@/components/area-card';

const OVERDUE_DAYS = 7; // as on the admin home page

// Admin → Money: the area's overview. Fees waiting (overdue first), parents who said they paid,
// students almost out of class credits, and what came in this month.
export default async function MoneyOverviewPage() {
  const now = new Date();
  const monthStart = new Date(`${istYmd(now).slice(0, 8)}01T00:00:00+05:30`);
  const [pending, received, balances] = await Promise.all([
    prisma.payment.findMany({ where: { status: 'PENDING' }, orderBy: { createdAt: 'asc' }, select: { id: true, amount: true, createdAt: true, parentPaidAt: true, student: { select: { name: true } } } }),
    prisma.payment.aggregate({ where: { status: 'PAID', updatedAt: { gte: monthStart } }, _sum: { amount: true }, _count: true }),
    creditBalances(),
  ]);
  const overdue = pending.filter((p) => p.createdAt < new Date(now.getTime() - OVERDUE_DAYS * 864e5));
  const checking = pending.filter((p) => p.parentPaidAt);
  const lowIds = [...balances].filter(([, b]) => b.left <= LOW_CREDITS).map(([id, b]) => ({ id, left: b.left }));
  const names = new Map((await prisma.user.findMany({ where: { id: { in: lowIds.map((l) => l.id) }, isActive: true }, select: { id: true, name: true } })).map((u) => [u.id, u.name]));
  const low = lowIds.filter((l) => names.has(l.id)).sort((a, b) => a.left - b.left);
  const sum = (ps: typeof pending) => formatRupees(ps.reduce((s, p) => s + Number(p.amount), 0));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Money" description="Fees, class credits and what came in this month." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AreaStat label="Fees due" value={`${sum(pending)} · ${pending.length}`} href="/admin/payments?status=PENDING" />
        <AreaStat label={`Overdue ${OVERDUE_DAYS}+ days`} value={`${sum(overdue)} · ${overdue.length}`} href="/admin/payments?status=PENDING&sort=recorded&dir=asc" />
        <AreaStat label="Received this month" value={`${formatRupees(Number(received._sum.amount ?? 0))} · ${received._count}`} href="/admin/payments?status=PAID" />
        <AreaStat label="Low on credits" value={low.length} href="/admin/credits" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <AreaCard title="Overdue fees" count={overdue.length} href="/admin/payments?status=PENDING&sort=recorded&dir=asc" empty={`No fee is older than ${OVERDUE_DAYS} days.`}>
          {overdue.slice(0, 8).map((p) => (
            <AreaRow key={p.id} href="/admin/payments?status=PENDING" title={`${p.student.name} · ${formatRupees(Number(p.amount))}`} meta={`asked ${formatIstDayLabel(p.createdAt)}`} />
          ))}
        </AreaCard>
        <AreaCard title="Parents say they paid" count={checking.length} href="/admin/payments?status=PENDING" empty="Nothing to check.">
          {checking.slice(0, 8).map((p) => (
            <AreaRow key={p.id} href="/admin/payments?status=PENDING" title={`${p.student.name} · ${formatRupees(Number(p.amount))}`} meta={`on ${formatIstDayLabel(p.parentPaidAt!)}`} />
          ))}
        </AreaCard>
        <AreaCard title={`Students at ${LOW_CREDITS} credits or fewer`} count={low.length} href="/admin/credits" empty="Everyone has classes left.">
          {low.slice(0, 8).map((l) => (
            <AreaRow key={l.id} href={`/admin/students/${l.id}`} title={names.get(l.id)!} meta={`${l.left} left`} />
          ))}
        </AreaCard>
      </div>
    </div>
  );
}
