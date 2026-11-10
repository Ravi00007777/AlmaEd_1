'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { classesByTeacher, monthRange } from '@/lib/payouts';
import { logActivity } from '@/lib/activity';

async function adminId() {
  const session = await auth();
  return session?.user.role === 'ADMIN' ? session.user.id : null;
}

export async function setPayRate(formData: FormData) {
  if (!(await adminId())) return;
  const teacherId = String(formData.get('teacherId') ?? '');
  const perClass = Number(formData.get('perClass'));
  if (!teacherId || !Number.isInteger(perClass) || perClass < 0 || perClass > 100000) return;
  await prisma.teacherPayRate.upsert({ where: { teacherId }, create: { teacherId, perClass }, update: { perClass } });
  const t = await prisma.user.findUnique({ where: { id: teacherId }, select: { name: true } });
  await logActivity('payout', `Set ${t?.name}'s rate to ₹${perClass} per class`);
  revalidatePath('/admin/payouts');
}

// Records the month as paid with the classes and amount as they are now, so later changes to the
// rate or the classes don't rewrite what was paid.
export async function markPayoutPaid(formData: FormData) {
  const recordedById = await adminId();
  if (!recordedById) return;
  const teacherId = String(formData.get('teacherId') ?? '');
  const { ym, start, end } = monthRange(String(formData.get('month') ?? ''));
  const [rate, classes] = await Promise.all([
    prisma.teacherPayRate.findUnique({ where: { teacherId } }),
    prisma.class.findMany({
      where: { scheduledAt: { gte: start, lt: end }, OR: [{ takenById: teacherId }, { takenById: null, batch: { teacherId } }] },
      select: { status: true, scheduledAt: true, takenById: true, batch: { select: { teacherId: true } } },
    }),
  ]);
  if (!rate) return;
  const count = classesByTeacher(classes).get(teacherId) ?? 0;
  await prisma.teacherPayout.upsert({
    where: { teacherId_month: { teacherId, month: ym } },
    create: { teacherId, month: ym, classes: count, amount: count * rate.perClass, recordedById },
    update: {},
  });
  const t = await prisma.user.findUnique({ where: { id: teacherId }, select: { name: true } });
  await logActivity('payout', `Marked ${ym} paid to ${t?.name}: ${count} classes, ₹${count * rate.perClass}`);
  revalidatePath('/admin/payouts');
}
