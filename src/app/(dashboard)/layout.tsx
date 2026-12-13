import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { DashboardShell } from '@/components/dashboard-shell';
import { aiClassesEnabled } from '@/lib/ai-classes/flag';
import { cookies } from 'next/headers';
import { adminWorkspace } from '@/lib/workspace';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const me = session?.user?.id
    ? await prisma.user.findUnique({ where: { id: session.user.id }, select: { image: true, trialEndsAt: true } })
    : null;
  // Admin's bell: requests to move a class or add an extra class still waiting (Admin → Reschedules).
  const requests =
    session?.user?.role === 'ADMIN'
      ? (await Promise.all([prisma.rescheduleRequest.count({ where: { status: 'PENDING' } }), prisma.classBooking.count({ where: { status: 'PENDING' } })])).reduce((a, b) => a + b, 0)
      : 0;

  return (
    <DashboardShell
      name={session?.user?.name ?? ''}
      image={me?.image}
      role={session?.user?.role ?? 'STUDENT'}
      aiGeneral={aiClassesEnabled()}
      trialEndsAt={me?.trialEndsAt?.toISOString() ?? null}
      dark={cookies().get('theme')?.value === 'dark'}
      requests={requests}
      workspace={session?.user?.role === 'ADMIN' ? adminWorkspace() : 'main'}
    >
      {children}
    </DashboardShell>
  );
}
