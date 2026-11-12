import { prisma } from '@/lib/prisma';
import { tickOnboardingStep } from '@/lib/onboarding-actions';
import { Card, CardContent } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';

/** Admin's welcome steps for the role that this person hasn't ticked yet; gone once all are done. */
export async function OnboardingCard({ userId, role }: { userId: string; role: 'STUDENT' | 'TEACHER' }) {
  const steps = await prisma.onboardingStep.findMany({ where: { role, done: { none: { userId } } }, orderBy: { position: 'asc' } });
  if (steps.length === 0) return null;
  return (
    <Card className="mb-4">
      <CardContent className="flex flex-col gap-2 pt-5">
        <p className="text-sm font-semibold text-ink">Getting started</p>
        <ul className="flex flex-col divide-y divide-line border-t border-line text-sm">
          {steps.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 py-2">
              <span className="whitespace-pre-line text-ink">{s.text}</span>
              <form action={tickOnboardingStep}>
                <input type="hidden" name="stepId" value={s.id} />
                <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
                  Done
                </button>
              </form>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
