'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { isCoTeacher } from '@/lib/co-teacher';

/** Saves the notes of a started class: admin, the batch's teacher or the teacher taking it. */
export async function saveClassNote(formData: FormData) {
  const session = await auth();
  const role = session?.user.role;
  if (role !== 'ADMIN' && role !== 'TEACHER') return;
  const userId = session!.user.id;
  const cls = await prisma.class.findUnique({
    where: { id: String(formData.get('classId') ?? '') },
    select: { id: true, batchId: true, scheduledAt: true, takenById: true, batch: { select: { teacherId: true } } },
  });
  if (!cls || cls.scheduledAt > new Date()) return;
  if (role === 'TEACHER' && cls.batch.teacherId !== userId && cls.takenById !== userId && !(await isCoTeacher(cls.batchId, userId))) return;

  const field = (k: string) => String(formData.get(k) ?? '').trim().slice(0, 1000) || null;
  const data = { covered: field('covered'), homework: field('homework'), familyNote: field('familyNote') };
  await prisma.classNote.upsert({ where: { classId: cls.id }, create: { classId: cls.id, teacherId: userId, ...data }, update: { ...data, teacherId: userId } });
  revalidatePath('/teacher/classes');
}
