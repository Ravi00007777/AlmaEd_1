'use server';

import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import { sendEmails } from '@/lib/notify';
import { paymentRequest } from '@/lib/email-templates';
import { UPI_ID, formatRupees, getUpiId, saveUpiId } from '@/lib/upi';

async function requireAdmin() {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') throw new Error('Not authorized.');
  return session;
}

const createPaymentSchema = z.object({
  studentId: z.string().min(1, 'Pick a student'),
  teacherId: z.string().min(1, 'Pick a teacher'),
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  note: z.string().trim().max(200).optional(),
});

export async function createPayment(_: unknown, formData: FormData) {
  const session = await requireAdmin();

  const parsed = createPaymentSchema.safeParse({
    studentId: formData.get('studentId'),
    teacherId: formData.get('teacherId'),
    amount: formData.get('amount'),
    note: formData.get('note') || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }

  await prisma.payment.create({
    data: { ...parsed.data, recordedById: session.user.id },
  });

  // Tell the family: amount, what for, the UPI ID, and a link to their Fees page.
  const student = await prisma.user.findUnique({ where: { id: parsed.data.studentId }, select: { name: true, email: true, altEmails: true } });
  if (student) {
    const feesUrl = `${(process.env.NEXTAUTH_URL || '').replace(/\/$/, '')}/student/payments`;
    const mail = paymentRequest(student.name, formatRupees(parsed.data.amount), parsed.data.note ?? null, await getUpiId(), feesUrl);
    await sendEmails([student], mail.subject, mail.html);
  }

  revalidatePath('/admin/payments');
  return { error: undefined };
}

export async function markPaymentStatus(formData: FormData) {
  await requireAdmin();

  const paymentId = formData.get('paymentId');
  const status = formData.get('status');
  if (typeof paymentId !== 'string' || (status !== 'PAID' && status !== 'PENDING')) return;

  // Back to pending means the money did not arrive: the parent's "I've paid" is cleared too.
  await prisma.payment.update({
    where: { id: paymentId },
    data: status === 'PAID' ? { status } : { status, parentPaidAt: null, parentReference: null },
  });
  revalidatePath('/admin/payments');
  revalidatePath('/student/payments');
}

export async function setUpiId(_: unknown, formData: FormData) {
  await requireAdmin();
  const upiId = String(formData.get('upiId') ?? '').trim();
  if (!UPI_ID.test(upiId)) return { error: 'Enter a UPI ID like almaed@okicici.', saved: false };
  await saveUpiId(upiId);
  revalidatePath('/admin/payments');
  revalidatePath('/student/payments');
  return { error: undefined, saved: true };
}
