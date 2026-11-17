'use server';

import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { isUserActive } from '@/lib/user-status';
import { createResetToken, isValidResetToken, resetTokenUserId } from '@/lib/reset-token';

const secret = () => {
  const s = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET;
  if (!s) throw new Error('NEXTAUTH_SECRET is not set');
  return s;
};

// Same answer whether or not the email exists, so the form can't be used to
// find out who has an account.
const SENT = 'If that email has an AlmaEd account, a reset link is on its way. It works for 1 hour.';

export async function requestPasswordReset(_: unknown, formData: FormData) {
  const email = String(formData.get('email') ?? '').trim();
  if (!z.string().email().safeParse(email).success) return { error: 'Enter a valid email address.' };

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, passwordHash: true },
  });
  // One email per account every 15 minutes, so the form can't flood someone's inbox. The answer stays the same.
  const key = `pwreset:${user?.id}`;
  const last = user && (await prisma.appSetting.findUnique({ where: { key } }));
  if (user && last && Date.now() - new Date(last.value).getTime() < 15 * 60e3) return { message: SENT };
  if (user && (await isUserActive(user.id))) {
    await prisma.appSetting.upsert({ where: { key }, create: { key, value: new Date().toISOString() }, update: { value: new Date().toISOString() } });
    const base = (process.env.NEXTAUTH_URL || '').replace(/\/$/, '');
    const link = `${base}/reset-password?token=${encodeURIComponent(createResetToken(user.id, user.passwordHash, secret()))}`;
    await sendEmails(
      [user],
      'Reset your AlmaEd password',
      `<p>Hi ${user.name},</p>
       <p>Someone asked to reset the password for your AlmaEd account. If it was you, set a new one here:</p>
       <p><a href="${link}">Choose a new password</a></p>
       <p>The link works for 1 hour. If you didn't ask for this, ignore this email; your password stays the same.</p>`,
    );
  }
  return { message: SENT };
}

const resetSchema = z
  .object({
    token: z.string().min(1),
    password: z.string().min(8, 'Use at least 8 characters.'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: 'The two passwords do not match.', path: ['confirm'] });

const EXPIRED = 'This reset link has expired or was already used. Ask for a new one.';

export async function resetPassword(_: unknown, formData: FormData) {
  const parsed = resetSchema.safeParse({
    token: formData.get('token'),
    password: formData.get('password'),
    confirm: formData.get('confirm'),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };

  const userId = resetTokenUserId(parsed.data.token);
  const user = userId
    ? await prisma.user.findUnique({ where: { id: userId }, select: { id: true, passwordHash: true } })
    : null;
  if (!user || !(await isUserActive(user.id)) || !isValidResetToken(parsed.data.token, user.passwordHash, secret())) {
    return { error: EXPIRED };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(parsed.data.password, 10) },
  });
  redirect('/login?reset=1');
}
