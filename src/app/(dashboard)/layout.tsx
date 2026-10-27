import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { DashboardShell } from '@/components/dashboard-shell';
import { aiClassesEnabled } from '@/lib/ai-classes/flag';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const me = session?.user?.id
    ? await prisma.user.findUnique({ where: { id: session.user.id }, select: { image: true, trialEndsAt: true } })
    : null;

  return (
    <DashboardShell name={session?.user?.name ?? ''} image={me?.image} role={session?.user?.role ?? 'STUDENT'} aiGeneral={aiClassesEnabled()} trialEndsAt={me?.trialEndsAt?.toISOString() ?? null}>
      {children}
    </DashboardShell>
  );
}
