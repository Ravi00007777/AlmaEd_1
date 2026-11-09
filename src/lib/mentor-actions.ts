'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

/** What a started class covered, and a note for the family. Admin, the batch's teacher or the class's marked teacher. */
export async function saveSessionLog(formData: FormData) {
  const session = await auth();
  const role = session?.user.role;
  if (role !== 'ADMIN' && role !== 'TEACHER') return;
  const userId = session!.user.id;
  const cls = await prisma.class.findUnique({ where: { id: String(formData.get('classId') ?? '') }, select: { id: true, batchId: true, scheduledAt: true, takenById: true, batch: { select: { teacherId: true } } } });
  if (!cls || cls.scheduledAt > new Date()) return;
  if (role === 'TEACHER' && cls.batch.teacherId !== userId && cls.takenById !== userId) return;
  const topics = String(formData.get('topics') ?? '').trim().slice(0, 500);
  const notes = String(formData.get('notes') ?? '').trim().slice(0, 2000) || null;
  if (!topics) return;
  await prisma.sessionLog.upsert({ where: { classId: cls.id }, create: { classId: cls.id, topics, notes, authorId: userId }, update: { topics, notes, authorId: userId } });
  revalidatePath('/teacher/classes');
  revalidatePath(`/admin/batches/${cls.batchId}`);
  revalidatePath('/parent');
}

const scoreSchema = z
  .object({
    studentId: z.string().min(1),
    takenOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    subject: z.string().trim().min(1).max(40),
    topic: z.string().trim().max(120).optional(),
    score: z.coerce.number().min(0),
    maxScore: z.coerce.number().positive().max(1000),
  })
  .refine((s) => s.score <= s.maxScore, { message: 'The score is more than the maximum.' });

/** A weekly test score for one of the teacher's own students (admin: any student). */
export async function addTestScore(_: unknown, formData: FormData): Promise<{ error?: string; ok?: boolean }> {
  const session = await auth();
  const role = session?.user.role;
  if (role !== 'ADMIN' && role !== 'TEACHER') return { error: 'Not authorized.' };
  const parsed = scoreSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Please check the score.' };
  const { takenOn, topic, ...s } = parsed.data;
  const mine = await prisma.batchStudent.findFirst({
    where: { studentId: s.studentId, ...(role === 'TEACHER' && { batch: { teacherId: session!.user.id } }) },
    select: { id: true },
  });
  if (!mine) return { error: 'That student is not in your batches.' };
  await prisma.testScore.create({ data: { ...s, topic: topic || null, takenOn: new Date(`${takenOn}T00:00:00+05:30`), teacherId: session!.user.id } });
  revalidatePath('/teacher/classes');
  revalidatePath('/parent');
  return { ok: true };
}
