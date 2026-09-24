import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { DashboardShell } from '@/components/dashboard-shell';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const me = session?.user?.id
    ? await prisma.user.findUnique({ where: { id: session.user.id }, select: { image: true } })
    : null;

  return (
    <DashboardShell name={session?.user?.name ?? ''} image={me?.image} role={session?.user?.role ?? 'STUDENT'}>
      {children}
    </DashboardShell>
  );
}
