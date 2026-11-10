'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { toMin } from '@/lib/availability';

// A teacher's own free hours: one weekday, a start and an end time (IST).
export async function addAvailability(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'TEACHER') return;
  const weekday = Number(formData.get('weekday'));
  const start = String(formData.get('start') ?? '');
  const end = String(formData.get('end') ?? '');
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6 || !(toMin(start) < toMin(end))) return;
  await prisma.teacherAvailability.create({ data: { teacherId: session.user.id, weekday, start, end } });
  revalidatePath('/teacher/availability');
}

export async function removeAvailability(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'TEACHER') return;
  await prisma.teacherAvailability.deleteMany({ where: { id: String(formData.get('id') ?? ''), teacherId: session.user.id } });
  revalidatePath('/teacher/availability');
}
