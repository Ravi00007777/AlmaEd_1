import { prisma } from '@/lib/prisma';
import { getInactiveUserIds } from '@/lib/user-status';
import { saveAgreement, saveEmailNote } from '@/lib/agreement-actions';
import { formatIst } from '@/lib/ist';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SubmitButton } from '@/components/form';
import { Badge } from '@/components/ui/badge';

// The student agreement: admin writes it, students agree on their dashboard. Saving a change asks
// everyone to agree again.
export default async function AdminAgreementPage() {
  const [latest, all, policy, welcome] = await Promise.all([
    prisma.agreement.findFirst({ orderBy: { createdAt: 'desc' }, include: { acceptances: true } }),
    prisma.user.findMany({ where: { role: 'STUDENT', trialEndsAt: null }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.appSetting.findUnique({ where: { key: 'email.cancellationPolicy' } }),
    prisma.appSetting.findUnique({ where: { key: 'email.welcomeNote' } }),
  ]);
  const inactive = await getInactiveUserIds(all.map((s) => s.id));
  const students = all.filter((s) => !inactive.has(s.id));
  const agreedAt = new Map(latest?.acceptances.map((a) => [a.userId, a.acceptedAt]) ?? []);
  const agreed = students.filter((s) => agreedAt.has(s.id)).length;

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader title="Student agreement" description="Your terms (fees, attendance, refunds). Students see it on their dashboard and click I agree." />
      <Card>
        <CardContent className="pt-5">
          <form action={saveAgreement} className="flex flex-col gap-3">
            <textarea
              name="body"
              required
              maxLength={10000}
              defaultValue={latest?.body ?? ''}
              className="min-h-64 rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-primary-500 focus:outline-none"
            />
            <p className="text-xs text-ink-subtle">{latest ? `Current version saved ${formatIst(latest.createdAt)}. Saving a change asks every student to agree again.` : 'Nothing saved yet.'}</p>
            <div>
              <SubmitButton>Save</SubmitButton>
            </div>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Cancellation policy in reminder emails</CardTitle>
          <CardDescription>A short note at the foot of the families’ reminders a day, an hour and 10 minutes before each class. Leave empty to leave it off.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={saveEmailNote} className="flex flex-col gap-3">
            <input type="hidden" name="key" value="email.cancellationPolicy" />
            <textarea
              name="value"
              maxLength={600}
              defaultValue={policy?.value ?? ''}
              placeholder="e.g. Please cancel at least 12 hours before the class from your dashboard."
              className="min-h-20 rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-primary-500 focus:outline-none"
            />
            <div>
              <SubmitButton>Save</SubmitButton>
            </div>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Note in the welcome email</CardTitle>
          <CardDescription>Added to the email families get when a new batch is set up for their child. Leave empty to leave it off.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={saveEmailNote} className="flex flex-col gap-3">
            <input type="hidden" name="key" value="email.welcomeNote" />
            <textarea
              name="value"
              maxLength={600}
              defaultValue={welcome?.value ?? ''}
              placeholder="e.g. Please keep a notebook and a pencil ready for every class."
              className="min-h-20 rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink focus:border-primary-500 focus:outline-none"
            />
            <div>
              <SubmitButton>Save</SubmitButton>
            </div>
          </form>
        </CardContent>
      </Card>
      {latest && (
        <Card>
          <CardHeader>
            <CardTitle>
              Agreed {agreed} of {students.length}
            </CardTitle>
            <CardDescription>For the current version.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col divide-y divide-line text-sm">
              {students.map((s) => {
                const at = agreedAt.get(s.id);
                return (
                  <li key={s.id} className="flex items-center justify-between py-2">
                    <span className="font-medium text-ink">{s.name}</span>
                    {at ? <Badge variant="success">Agreed {formatIst(at)}</Badge> : <Badge variant="warning">Not yet</Badge>}
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
