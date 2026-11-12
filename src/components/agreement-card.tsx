import { prisma } from '@/lib/prisma';
import { acceptAgreement } from '@/lib/agreement-actions';
import { Card, CardContent } from '@/components/ui/card';
import { SubmitButton } from '@/components/form';

/** The latest student agreement, until the student (or parent) agrees to it. */
export async function AgreementCard({ userId }: { userId: string }) {
  const a = await prisma.agreement.findFirst({ orderBy: { createdAt: 'desc' }, include: { acceptances: { where: { userId }, select: { userId: true } } } });
  if (!a || a.acceptances.length > 0) return null;
  return (
    <Card className="mb-4 border-primary-200">
      <CardContent className="flex flex-col gap-3 pt-5">
        <p className="text-sm font-semibold text-ink">Please read and agree to AlmaEd’s student agreement</p>
        <div className="max-h-64 overflow-y-auto whitespace-pre-line rounded-md border border-line bg-surface-muted p-3 text-sm text-ink-muted">{a.body}</div>
        <form action={acceptAgreement}>
          <input type="hidden" name="agreementId" value={a.id} />
          <SubmitButton>I agree</SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}
