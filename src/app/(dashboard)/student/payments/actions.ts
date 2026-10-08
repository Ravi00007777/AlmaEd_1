'use server';

import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { revalidatePath } from 'next/cache';

/** The parent tapped "I've paid": flags their own pending payment for admin to check. */
export async function markIPaid(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') return;
  const paymentId = String(formData.get('paymentId') ?? '');
  const reference = String(formData.get('reference') ?? '').trim().slice(0, 100);

  // Only their own payment, and only while it is still pending.
  await prisma.payment.updateMany({
    where: { id: paymentId, studentId: session.user.id, status: 'PENDING' },
    data: { parentPaidAt: new Date(), parentReference: reference || null },
  });
  revalidatePath('/student/payments');
  revalidatePath('/admin/payments');
}
