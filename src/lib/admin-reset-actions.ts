'use server';

import bcrypt from 'bcryptjs';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { tempPassword } from '@/lib/temp-password';

// Passwords are only ever stored as bcrypt hashes, so admin can't see one;
// instead admin sets a fresh random one and passes it on. It is returned
// once, here, and never stored in readable form.
export async function adminResetPassword(userId: string): Promise<{ password?: string; error?: string }> {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') return { error: 'Not authorized.' };

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  // Admin accounts are left out on purpose: one admin must not be able to take over another.
  if (!user || (user.role !== 'TEACHER' && user.role !== 'STUDENT')) return { error: 'That account cannot be reset here.' };

  const password = tempPassword();
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await bcrypt.hash(password, 10) } });
  return { password };
}
