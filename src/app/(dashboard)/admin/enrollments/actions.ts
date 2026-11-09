'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { planById } from '@/config/pricing';

const schema = z.object({
  studentId: z.string().min(1),
  planId: z.string().min(1),
  classes: z.coerce.number().int().min(1).max(1000),
  paymentId: z.string().optional(),
  startsAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().max(500).optional(),
});

/** Admin: a plan the family has paid for (by UPI). The payment, if given, must be this student's and PAID. */
export async function createEnrollment(_: unknown, formData: FormData): Promise<{ error?: string; ok?: boolean }> {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') return { error: 'Not authorized.' };
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: 'Please fill in the student, plan, classes and start date.' };
  const { studentId, planId, classes, paymentId, startsAt, note } = parsed.data;
  const plan = planById(planId);
  if (!plan) return { error: 'Unknown plan.' };
  if (!(await prisma.user.findFirst({ where: { id: studentId, role: 'STUDENT' }, select: { id: true } }))) return { error: 'Unknown student.' };
  if (paymentId) {
    const payment = await prisma.payment.findFirst({ where: { id: paymentId, studentId, status: 'PAID' }, select: { id: true } });
    if (!payment) return { error: 'That payment is not a received payment of this student.' };
    if (await prisma.enrollment.findUnique({ where: { paymentId } })) return { error: 'That payment already has an enrollment.' };
  }
  // IST midnight of the start date; the plan runs for its months.
  const start = new Date(`${startsAt}T00:00:00+05:30`);
  const end = new Date(start);
  end.setMonth(end.getMonth() + plan.months);
  await prisma.enrollment.create({
    data: { studentId, planId, classesPurchased: classes, classesRemaining: classes, paymentId: paymentId || null, startsAt: start, endsAt: end, note: note || null, createdById: session.user.id },
  });
  revalidatePath('/admin/enrollments');
  return { ok: true };
}
