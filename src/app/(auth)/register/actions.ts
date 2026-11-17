'use server';

import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { signIn } from '@/lib/auth';
import { TRIAL_HOME, trialEnd } from '@/lib/trial';

// The free 7-day trial (/register): a student account that sees only the AI classes until
// trialEndsAt (src/lib/trial.ts). Every other account is still created by admin.
const schema = z.object({
  name: z.string().trim().min(2, "Enter the student's name").max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(8, 'Use at least 8 characters for the password').max(72),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, ''))
    .refine((v) => v === '' || /^\+?\d{10,13}$/.test(v), 'Enter a 10-digit mobile number, or leave it empty'),
  agree: z.literal('on', { errorMap: () => ({ message: 'A parent needs to agree to the terms first' }) }),
});

export async function registerTrial(_: unknown, formData: FormData) {
  // A field people never see: filled in, it's a bot.
  if (formData.get('website')) return { error: 'Something went wrong. Please try again.' };
  const parsed = schema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
    password: formData.get('password'),
    phone: formData.get('phone') ?? '',
    agree: formData.get('agree'),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the form and try again.' };
  const { name, email, password, phone } = parsed.data;

  // ponytail: a site-wide cap, not per address; per-IP limits if bots ever get past it.
  if ((await prisma.user.count({ where: { trialEndsAt: { not: null }, createdAt: { gte: new Date(Date.now() - 3600e3) } } })) >= 20) {
    return { error: 'Too many sign-ups right now. Please try again in an hour.' };
  }
  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) {
    return { error: 'An account with this email already exists. Log in instead.' };
  }
  await prisma.user.create({
    data: { role: 'STUDENT', name, email, phone: phone || null, passwordHash: await bcrypt.hash(password, 10), trialEndsAt: trialEnd() },
  });
  // Straight into the trial dashboard (signIn redirects; it is not an error to catch).
  await signIn('credentials', { email, password, redirectTo: TRIAL_HOME });
  return { error: undefined };
}
