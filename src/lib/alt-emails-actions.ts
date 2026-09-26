'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { normaliseAltEmails } from '@/lib/alt-emails';

// Saves a person's extra notification emails. A teacher or student can edit
// their own; admin can edit any teacher's or student's. The main email is
// not editable here.
export async function saveAltEmails(userId: string, input: string[]): Promise<{ emails?: string[]; error?: string }> {
  const session = await auth();
  if (!session) return { error: 'Not logged in.' };

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, role: true } });
  if (!user) return { error: 'Account not found.' };
  const isSelf = session.user.id === userId;
  const isAdminEditingPerson = session.user.role === 'ADMIN' && (user.role === 'TEACHER' || user.role === 'STUDENT');
  if (!isSelf && !isAdminEditingPerson) return { error: 'Not authorized.' };

  const result = normaliseAltEmails(input, user.email);
  if (result.error) return { error: result.error };

  await prisma.user.update({ where: { id: userId }, data: { altEmails: result.emails } });
  revalidatePath('/', 'layout');
  return { emails: result.emails };
}
