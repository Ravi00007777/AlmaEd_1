import { prisma } from '@/lib/prisma';
import { getInactiveUserIds } from '@/lib/user-status';
import { creditBalances, LOW_CREDITS } from '@/lib/credits';
import { addCreditPack } from '@/lib/credit-actions';
import { formatIstDay } from '@/lib/ist';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select, SubmitButton } from '@/components/form';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { CreditHistory } from '@/components/credit-history';

// Prepaid class packs: admin adds them; each class that ends uses one. Admin is emailed at
// LOW_CREDITS left (from the class-alerts cron).
export default async function AdminCreditsPage() {
  const all = await prisma.user.findMany({ where: { role: 'STUDENT', trialEndsAt: null }, select: { id: true, name: true }, orderBy: { name: 'asc' } });
  const inactive = await getInactiveUserIds(all.map((s) => s.id));
  const students = all.filter((s) => !inactive.has(s.id));
  const balances = await creditBalances();
  const rows = students.filter((s) => balances.has(s.id)).map((s) => ({ ...s, ...balances.get(s.id)! })).sort((a, b) => a.left - b.left);

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <PageHeader title="Class credits" description={`Prepaid packs of classes. Each class that ends uses one, attended or not. You get an email when a student has ${LOW_CREDITS} left.`} />
      <Card>
        <CardHeader>
          <CardTitle>Add a pack</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={addCreditPack} className="flex flex-wrap items-end gap-3 text-sm">
            <label className="flex flex-col gap-1">
              Student
              <Select name="studentId" required>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </label>
            <label className="flex flex-col gap-1">
              Classes
              <Input name="classes" type="number" min={1} max={500} required defaultValue={12} className="w-24" />
            </label>
            <label className="flex min-w-40 flex-1 flex-col gap-1">
              Note (optional)
              <Input name="note" maxLength={200} placeholder="e.g. paid Nov fees" />
            </label>
            <SubmitButton>Add</SubmitButton>
          </form>
        </CardContent>
      </Card>
      {rows.length > 0 && (
        <Card>
          <CardContent className="overflow-x-auto pt-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Bought</TableHead>
                  <TableHead>Used</TableHead>
                  <TableHead>Left</TableHead>
                  <TableHead>Last pack</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell className="tabular-nums">{r.bought}</TableCell>
                    <TableCell className="tabular-nums">{r.used}</TableCell>
                    <TableCell>
                      <Badge variant={r.left <= 0 ? 'danger' : r.left <= LOW_CREDITS ? 'warning' : 'success'}>{r.left}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-ink-muted">
                      {r.latest.classes} on {formatIstDay(r.latest.createdAt)}
                      {r.latest.note && ` · ${r.latest.note}`}
                      <CreditHistory studentId={r.id} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
