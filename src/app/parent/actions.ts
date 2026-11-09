'use server';

import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { emailSignInLink, hashToken as hash } from '@/lib/parent-link';
import { endParentSession, startParentSession } from '@/lib/parent-session';

/** Emails a one-time sign-in link. Says the same thing whether or not the email is known. */
export async function requestSignInLink(_: unknown, formData: FormData): Promise<{ sent?: boolean; error?: string }> {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: 'Please enter your email.' };
  const parent = await prisma.parent.findUnique({ where: { email } });
  if (parent) await emailSignInLink(parent);
  return { sent: true };
}

/** Uses the link (from a button press, so email scanners that open links don't use it up). */
export async function signInWithLink(formData: FormData) {
  const token = String(formData.get('t') ?? '');
  const row = token ? await prisma.parentLoginToken.findUnique({ where: { tokenHash: hash(token) } }) : null;
  if (!row || row.usedAt || row.expiresAt < new Date()) redirect('/parent/login?expired=1');
  // Only the first press wins: a second, simultaneous one updates nothing.
  const { count } = await prisma.parentLoginToken.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
  if (count === 0) redirect('/parent/login?expired=1');
  startParentSession(row.parentId);
  redirect('/parent');
}

export async function signOutParent() {
  endParentSession();
  redirect('/parent/login');
}
