'use server';

import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { paymentLink, razorpayOn } from '@/lib/razorpay';
import { siblingIds } from '@/lib/family';

/** The parent tapped "I've paid": flags a pending payment of this child or a sibling for admin to check. */
export async function markIPaid(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') return;
  const paymentId = String(formData.get('paymentId') ?? '');
  const reference = String(formData.get('reference') ?? '').trim().slice(0, 100);

  // Only their family's payment, and only while it is still pending.
  await prisma.payment.updateMany({
    where: { id: paymentId, studentId: { in: [session.user.id, ...(await siblingIds(session.user.id))] }, status: 'PENDING' },
    data: { parentPaidAt: new Date(), parentReference: reference || null },
  });
  revalidatePath('/student/payments');
  revalidatePath('/student/family');
  revalidatePath('/admin/payments');
}

/** "Pay online": a Razorpay page for this pending fee of this child or a sibling (lib/razorpay.ts). */
export async function payOnline(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT' || !razorpayOn()) return;
  const p = await prisma.payment.findFirst({
    where: { id: String(formData.get('paymentId') ?? ''), studentId: { in: [session.user.id, ...(await siblingIds(session.user.id))] }, status: 'PENDING' },
    select: { id: true, amount: true, note: true, student: { select: { name: true, email: true } } },
  });
  if (!p) return;
  const site = (process.env.NEXTAUTH_URL || '').replace(/\/$/, '');
  const url = await paymentLink({ ...p, amount: Number(p.amount) }, `${site}/api/razorpay/callback`);
  redirect(url ?? '/student/payments?online=failed');
}
