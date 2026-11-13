'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logActivity } from '@/lib/activity';

/** Admin: saves the student or teacher agreement as a new version; everyone on that side is asked to agree again. */
export async function saveAgreement(formData: FormData) {
  if ((await auth())?.user.role !== 'ADMIN') return;
  const audience = formData.get('audience') === 'TEACHER' ? 'TEACHER' : 'STUDENT';
  const body = String(formData.get('body') ?? '').trim().slice(0, 10000);
  if (!body) return;
  const latest = await prisma.agreement.findFirst({ where: { audience }, orderBy: { createdAt: 'desc' } });
  if (latest?.body === body) return;
  await prisma.agreement.create({ data: { body, audience } });
  await logActivity('agreement', `Updated the ${audience === 'TEACHER' ? 'teacher' : 'student'} agreement`);
  revalidatePath('/admin/agreement');
}

/** Student (or parent on the student login), or teacher: agrees to the latest version of their side's agreement. */
export async function acceptAgreement(formData: FormData) {
  const session = await auth();
  const role = session?.user.role;
  if (role !== 'STUDENT' && role !== 'TEACHER') return;
  const latest = await prisma.agreement.findFirst({ where: { audience: role }, orderBy: { createdAt: 'desc' }, select: { id: true } });
  if (!latest || latest.id !== formData.get('agreementId')) return;
  await prisma.agreementAcceptance.upsert({
    where: { agreementId_userId: { agreementId: latest.id, userId: session!.user.id } },
    create: { agreementId: latest.id, userId: session!.user.id },
    update: {},
  });
  revalidatePath(role === 'TEACHER' ? '/teacher' : '/student');
}

// Admin's notes in families' emails: the cancellation policy at the foot of class reminders, and a
// note in the welcome email.
const EMAIL_NOTES = ['email.cancellationPolicy', 'email.welcomeNote'];

/** Admin: save one of the EMAIL_NOTES (empty removes it). */
export async function saveEmailNote(formData: FormData) {
  if ((await auth())?.user.role !== 'ADMIN') return;
  const key = String(formData.get('key') ?? '');
  if (!EMAIL_NOTES.includes(key)) return;
  const value = String(formData.get('value') ?? '').trim().slice(0, 600);
  if (value) await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  else await prisma.appSetting.deleteMany({ where: { key } });
  revalidatePath('/admin/agreement');
}
