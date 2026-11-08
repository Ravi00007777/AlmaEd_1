'use server';

import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { revalidatePath } from 'next/cache';

/** The student's star rating (and optional comment) of a class of their batch that has started. */
export async function rateClass(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') return;
  const studentId = session.user.id;
  const classId = String(formData.get('classId') ?? '');
  const stars = Number(formData.get('stars'));
  const comment = String(formData.get('comment') ?? '').trim().slice(0, 500) || null;
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return;

  const cls = await prisma.class.findFirst({
    where: { id: classId, scheduledAt: { lte: new Date() }, batch: { students: { some: { studentId } } } },
    select: { id: true },
  });
  if (!cls) return;
  await prisma.classFeedback.upsert({
    where: { classId_studentId: { classId, studentId } },
    create: { classId, studentId, stars, comment },
    update: { stars, comment },
  });
  revalidatePath('/student');
}
