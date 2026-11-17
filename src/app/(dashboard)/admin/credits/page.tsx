import { prisma } from '@/lib/prisma';
import { getInactiveUserIds } from '@/lib/user-status';
import { creditBalances, creditRules, LOW_CREDITS } from '@/lib/credits';
import { addCreditPack, saveCreditRules } from '@/lib/credit-actions';
import { formatIstDay } from '@/lib/ist';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select, SubmitButton } from '@/components/form';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { CreditHistory } from '@/components/credit-history';

// Prepaid class packs: admin adds them (or takes credits off); each class that ends uses one,
// under the credit rules below. Admin, and the family when that rule is on, are emailed at
// LOW_CREDITS left (from the class-alerts cron).
export default async function AdminCreditsPage() {
  const rules = await creditRules();
  const all = await prisma.user.findMany({ where: { role: 'STUDENT', trialEndsAt: null }, select: { id: true, name: true }, orderBy: { name: 'asc' } });
  const inactive = await getInactiveUserIds(all.map((s) => s.id));
  const students = all.filter((s) => !inactive.has(s.id));
  const balances = await creditBalances();
  const rows = students.filter((s) => balances.has(s.id)).map((s) => ({ ...s, ...balances.get(s.id)! })).sort((a, b) => a.left - b.left);

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <PageHeader title="Class credits" description={`Prepaid packs of classes. Each class that ends uses one, under the rules below. You get an email when a student has ${LOW_CREDITS} left.`} />
      <Card>
        <CardHeader>
          <CardTitle>Add a pack or adjust</CardTitle>
          <CardDescription>A minus number takes credits off, e.g. −1 with the note &ldquo;Late cancellation 17 Nov&rdquo;, or −1 for a two-hour class.</CardDescription>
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
              <Input name="classes" type="number" min={-50} max={500} required defaultValue={12} className="w-24" />
            </label>
            <label className="flex min-w-40 flex-1 flex-col gap-1">
              Note (optional)
              <Input name="note" maxLength={200} placeholder="e.g. paid Nov fees, or late cancellation" />
            </label>
            <SubmitButton>Add</SubmitButton>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Credit rules</CardTitle>
          <CardDescription>When an ended class uses a credit. Changing a rule recounts every balance.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={saveCreditRules} className="flex flex-col gap-3 text-sm">
            <label className="flex items-start gap-2">
              <input type="checkbox" name="chargeAbsent" defaultChecked={rules.chargeAbsent} className="mt-1" />
              <span>
                Charge a student who was marked absent
                <span className="block text-xs text-ink-subtle">Off: a class the teacher marked them absent in doesn&rsquo;t use a credit.</span>
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input type="checkbox" name="chargeNotStarted" defaultChecked={rules.chargeNotStarted} className="mt-1" />
              <span>
                Charge an online class the teacher never started
                <span className="block text-xs text-ink-subtle">Off: a class nobody started with &ldquo;Start class and recording&rdquo; doesn&rsquo;t use a credit.</span>
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input type="checkbox" name="familyAlert" defaultChecked={rules.familyAlert} className="mt-1" />
              <span>
                Email the family when {LOW_CREDITS} classes are left
                <span className="block text-xs text-ink-subtle">A renewal reminder, once per pack. You are always emailed.</span>
              </span>
            </label>
            <div>
              <SubmitButton>Save rules</SubmitButton>
            </div>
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
