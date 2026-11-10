import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { classesByTeacher, monthRange } from '@/lib/payouts';
import { formatRupees } from '@/lib/upi';
import { formatIstDay } from '@/lib/ist';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

const MONTHS = 6;

// The teacher's last six months: classes taken, what they come to at their rate, and whether
// admin has marked the month paid.
export default async function TeacherEarningsPage() {
  const session = await auth();
  const teacherId = session!.user.id;
  const [y, m] = monthRange().ym.split('-').map(Number);
  const months = Array.from({ length: MONTHS }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    return monthRange(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  });
  const [rate, classes, payouts] = await Promise.all([
    prisma.teacherPayRate.findUnique({ where: { teacherId } }),
    prisma.class.findMany({
      where: { scheduledAt: { gte: months[MONTHS - 1].start, lt: months[0].end }, OR: [{ takenById: teacherId }, { takenById: null, batch: { teacherId } }] },
      select: { status: true, scheduledAt: true, takenById: true, batch: { select: { teacherId: true } } },
    }),
    prisma.teacherPayout.findMany({ where: { teacherId } }),
  ]);
  const paidOf = new Map(payouts.map((p) => [p.month, p]));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Earnings"
        description={rate ? `Your rate is ${formatRupees(rate.perClass)} per class. A class counts once it has ended.` : 'Admin hasn’t set your per-class rate yet.'}
      />
      <Card>
        <CardContent className="overflow-x-auto pt-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Month</TableHead>
                <TableHead>Classes</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {months.map((m) => {
                const paid = paidOf.get(m.ym);
                const count = classesByTeacher(classes.filter((c) => c.scheduledAt >= m.start && c.scheduledAt < m.end)).get(teacherId) ?? 0;
                return (
                  <TableRow key={m.ym}>
                    <TableCell className="font-medium">{m.start.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', month: 'long', year: 'numeric' })}</TableCell>
                    <TableCell className="tabular-nums">{paid ? paid.classes : count}</TableCell>
                    <TableCell className="tabular-nums">{paid ? formatRupees(paid.amount) : rate ? formatRupees(count * rate.perClass) : '—'}</TableCell>
                    <TableCell>{paid ? <Badge variant="success">Paid {formatIstDay(paid.paidAt)}</Badge> : <span className="text-xs text-ink-subtle">Not paid yet</span>}</TableCell>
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
