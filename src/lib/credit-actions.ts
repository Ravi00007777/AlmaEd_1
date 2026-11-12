'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logActivity } from '@/lib/activity';

/** Admin: adds a pack of classes to a student. */
export async function addCreditPack(formData: FormData) {
  if ((await auth())?.user.role !== 'ADMIN') return;
  const studentId = String(formData.get('studentId') ?? '');
  const classes = Number(formData.get('classes'));
  const note = String(formData.get('note') ?? '').trim().slice(0, 200) || null;
  if (!Number.isInteger(classes) || classes < 1 || classes > 500) return;
  const s = await prisma.user.findFirst({ where: { id: studentId, role: 'STUDENT' }, select: { name: true } });
  if (!s) return;
  await prisma.creditPack.create({ data: { studentId, classes, note } });
  await logActivity('payment', `Added ${classes} class credits for ${s.name}${note ? ` (${note})` : ''}`);
  revalidatePath('/admin/credits');
}
