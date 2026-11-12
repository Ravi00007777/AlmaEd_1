'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const field = (f: FormData, k: string) => String(f.get(k) ?? '').trim().slice(0, 100) || null;

/** Student (or parent on the student login): their school, class, board and parent's name. */
export async function saveStudentDetails(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') return;
  const data = { school: field(formData, 'school'), grade: field(formData, 'grade'), board: field(formData, 'board'), parentName: field(formData, 'parentName') };
  await prisma.studentDetails.upsert({ where: { studentId: session.user.id }, create: { studentId: session.user.id, ...data }, update: data });
  revalidatePath('/student/profile');
  revalidatePath('/student');
}
