'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logActivity } from '@/lib/activity';
import { teachesBatch } from '@/lib/co-teacher';
import { teacherRestrictions } from '@/lib/teacher-restrictions';

/** Admin, or a teacher for their own students when admin allows it: adds a pack of classes to a student. */
export async function addCreditPack(formData: FormData) {
  const session = await auth();
  const role = session?.user.role;
  if (role !== 'ADMIN' && !(role === 'TEACHER' && (await teacherRestrictions()).credits)) return;
  const studentId = String(formData.get('studentId') ?? '');
  const classes = Number(formData.get('classes'));
  const note = String(formData.get('note') ?? '').trim().slice(0, 200) || null;
  if (!Number.isInteger(classes) || classes < 1 || classes > 500) return;
  const mine = role === 'TEACHER' ? { batchMemberships: { some: { batch: { ...teachesBatch(session!.user.id), archivedAt: null } } } } : {};
  const s = await prisma.user.findFirst({ where: { id: studentId, role: 'STUDENT', ...mine }, select: { name: true } });
  if (!s) return;
  await prisma.creditPack.create({ data: { studentId, classes, note } });
  await logActivity('payment', `${role === 'TEACHER' ? `${session!.user.name} added` : 'Added'} ${classes} class credits for ${s.name}${note ? ` (${note})` : ''}`);
  revalidatePath('/admin/credits');
  revalidatePath('/teacher');
}
