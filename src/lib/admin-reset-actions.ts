'use server';

import bcrypt from 'bcryptjs';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// Passwords are only ever stored as bcrypt hashes, so admin can't see one;
// instead admin sets a new one and passes it on. Only its hash is stored.
export async function adminSetPassword(userId: string, password: string): Promise<{ error?: string }> {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') return { error: 'Not authorized.' };
  if (password.length < 8) return { error: 'Use at least 8 characters.' };

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  // Admin accounts are left out on purpose: one admin must not be able to take over another.
  if (!user || (user.role !== 'TEACHER' && user.role !== 'STUDENT')) return { error: 'That account cannot be reset here.' };

  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await bcrypt.hash(password, 10) } });
  return {};
}
