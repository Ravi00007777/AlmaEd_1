import { notFound } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { SignOutButton } from '@/components/sign-out-button';

/**
 * Each dashboard section's layout checks the role itself, not only the middleware, and that the
 * account is still active (a removed account's login lasts until its session expires otherwise).
 * Returns null when the person may see the section, else what to show instead.
 */
export async function roleGate(role: 'ADMIN' | 'TEACHER' | 'STUDENT') {
  const session = await auth();
  const me = session?.user.id ? await prisma.user.findUnique({ where: { id: session.user.id }, select: { role: true, isActive: true } }) : null;
  if (!me || me.role !== role) notFound();
  if (!me.isActive)
    return (
      <div className="flex flex-col items-start gap-3 text-sm text-ink">
        <p>This account is no longer active. Please contact AlmaED if you think this is a mistake.</p>
        <SignOutButton />
      </div>
    );
  return null;
}
