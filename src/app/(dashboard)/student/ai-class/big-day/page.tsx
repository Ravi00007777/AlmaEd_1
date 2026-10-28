import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-header';
import { trialOver } from '@/lib/trial';
import { BigDay } from './big-day';

// Almo's Big Day at Home (src/lib/big-day.ts): fractions as one Saturday getting the house ready for Dadi.
export default async function BigDayPage() {
  const session = await auth();
  const me = await prisma.user.findUnique({ where: { id: session!.user.id }, select: { trialEndsAt: true } });
  // A trial that has ended sees the way to continue on the AI classes page.
  if (trialOver(me?.trialEndsAt)) redirect('/student/ai-class');
  return (
    <div>
      <PageHeader title="Almo's Big Day at Home" description="Dadi arrives by train at 7 pm. Help Almo get every room ready before she rings the bell." />
      <BigDay name={session!.user.name?.split(' ')[0] || 'Home Helper'} />
    </div>
  );
}
