import { prisma } from '@/lib/prisma';
import { addOnboardingStep, removeOnboardingStep } from '@/lib/onboarding-actions';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, SubmitButton } from '@/components/form';
import { buttonVariants } from '@/components/ui/button';

const ROLES = [
  ['STUDENT', 'Students'],
  ['TEACHER', 'Teachers'],
] as const;

// Welcome steps new students and teachers see on their dashboard until they tick each one.
export default async function AdminOnboardingPage() {
  const steps = await prisma.onboardingStep.findMany({ include: { _count: { select: { done: true } } }, orderBy: { position: 'asc' } });
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader title="Welcome steps" description="A short checklist on each student’s and teacher’s dashboard, e.g. “Test your Google Meet link”. It disappears once they tick every step." />
      {ROLES.map(([role, label]) => (
        <Card key={role}>
          <CardHeader>
            <CardTitle>{label}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <ol className="flex flex-col divide-y divide-line text-sm">
              {steps
                .filter((s) => s.role === role)
                .map((s, i) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-2">
                    <span>
                      <span className="tabular-nums text-ink-subtle">{i + 1}.</span> <span className="text-ink">{s.text}</span>{' '}
                      <span className="text-xs text-ink-subtle">· {s._count.done} done</span>
                    </span>
                    <form action={removeOnboardingStep}>
                      <input type="hidden" name="id" value={s.id} />
                      <button type="submit" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                        Remove
                      </button>
                    </form>
                  </li>
                ))}
            </ol>
            <form action={addOnboardingStep} className="flex items-end gap-3">
              <input type="hidden" name="role" value={role} />
              <Input name="text" required maxLength={300} placeholder="New step" className="flex-1" />
              <SubmitButton>Add</SubmitButton>
            </form>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
