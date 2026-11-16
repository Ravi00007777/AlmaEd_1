'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { isCoTeacher } from '@/lib/co-teacher';
import { analyse, scrub } from '@/lib/meet-notes';

export type PasteResult = { error?: string; ok?: string } | undefined;

/** Teacher → Classes: the class's notes from Gemini's Take notes, pasted in; analysed at once. */
export async function pasteMeetNotes(_: PasteResult, formData: FormData): Promise<PasteResult> {
  const session = await auth();
  if (session?.user.role !== 'TEACHER') return { error: 'Not authorized.' };
  const userId = session.user.id;
  const cls = await prisma.class.findUnique({
    where: { id: String(formData.get('classId') ?? '') },
    select: { id: true, batchId: true, scheduledAt: true, takenById: true, batch: { select: { teacherId: true } } },
  });
  if (!cls || cls.scheduledAt > new Date()) return { error: 'Pick a class that has started.' };
  if (cls.batch.teacherId !== userId && cls.takenById !== userId && !(await isCoTeacher(cls.batchId, userId))) return { error: 'Not your class.' };
  const text = scrub(String(formData.get('notes') ?? '').trim().slice(0, 20000));
  if (text.length < 50) return { error: 'Paste the whole notes from the Google Doc.' };

  const lines = [{ s: 'Notes', t: text }];
  await prisma.classTranscript.upsert({ where: { classId: cls.id }, create: { classId: cls.id, teacherId: userId, lines }, update: { lines, teacherId: userId, analysedAt: null } });
  const ok = await analyse(cls.id, userId, lines);
  revalidatePath('/teacher/classes');
  return ok ? { ok: 'Report ready below, and emailed to you.' } : { error: 'Saved. The AI is busy; the report comes within the hour.' };
}
