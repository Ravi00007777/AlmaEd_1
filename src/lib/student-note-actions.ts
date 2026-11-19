'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

/** Admin: save a student's private note (empty removes it). */
export async function saveStudentNote(formData: FormData) {
  if ((await auth())?.user.role !== 'ADMIN') return;
  const studentId = String(formData.get('studentId') ?? '');
  const body = String(formData.get('body') ?? '').trim().slice(0, 2000);
  if (body) await prisma.studentNote.upsert({ where: { studentId }, create: { studentId, body }, update: { body } });
  else await prisma.studentNote.deleteMany({ where: { studentId } });
  revalidatePath('/admin/students', 'layout');
}
