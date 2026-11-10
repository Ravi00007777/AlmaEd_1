'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { toMin, YMD } from '@/lib/availability';
import { logActivity } from '@/lib/activity';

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

// Leave: whole IST days, from..to inclusive, up to a year long.
export async function addLeave(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'TEACHER') return;
  const from = String(formData.get('from') ?? '');
  const to = String(formData.get('to') ?? '') || from;
  if (!YMD.test(from) || !YMD.test(to) || to < from || Date.parse(to) - Date.parse(from) > 366 * 864e5) return;
  const note = String(formData.get('note') ?? '').trim().slice(0, 200) || null;
  await prisma.teacherLeave.create({ data: { teacherId: session.user.id, from, to, note } });
  await logActivity('leave', `Added leave ${from === to ? from : `${from} to ${to}`}${note ? `: ${note}` : ''}`);
  revalidatePath('/teacher/availability');
}

export async function removeLeave(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'TEACHER') return;
  await prisma.teacherLeave.deleteMany({ where: { id: String(formData.get('id') ?? ''), teacherId: session.user.id } });
  revalidatePath('/teacher/availability');
}
