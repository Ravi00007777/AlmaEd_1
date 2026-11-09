import { createHash, randomBytes } from 'crypto';
import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { parentSignIn } from '@/lib/email-templates';

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** Emails the parent a one-time, 30-minute sign-in link. At most 5 an hour; false if over that or not sent. */
export async function emailSignInLink(parent: { id: string; name: string; email: string }): Promise<boolean> {
  if ((await prisma.parentLoginToken.count({ where: { parentId: parent.id, createdAt: { gte: new Date(Date.now() - 3600e3) } } })) >= 5) return false;
  const token = randomBytes(32).toString('base64url');
  await prisma.parentLoginToken.create({ data: { parentId: parent.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 30 * 60e3) } });
  const site = process.env.NEXTAUTH_URL ?? 'https://alma-ed-1.vercel.app';
  const mail = parentSignIn(parent.name, `${site}/parent/auth?t=${token}`);
  return (await sendEmails([{ email: parent.email }], mail.subject, mail.html)).length === 0;
}
