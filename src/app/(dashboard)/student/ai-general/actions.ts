'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { aiClassesEnabled } from '@/lib/ai-classes/flag';

// AI general classes: a student asks for a seat in a founding cohort (admin approves), and a parent
// gives consent before the first session.
async function student() {
  const session = await auth();
  return aiClassesEnabled() && session?.user.role === 'STUDENT' ? session.user.id : null;
}

export async function requestSeat(formData: FormData) {
  const studentId = await student();
  if (!studentId) return;
  const note = z.string().max(300).safeParse(formData.get('note') ?? '');
  const pending = await prisma.aiClassSeatRequest.findFirst({ where: { studentId, status: 'pending' }, select: { id: true } });
  if (!pending) await prisma.aiClassSeatRequest.create({ data: { studentId, note: note.success && note.data.trim() ? note.data.trim() : null } });
  revalidatePath('/student/ai-general');
}

export async function giveConsent(formData: FormData) {
  const studentId = await student();
  if (!studentId) return;
  const parentName = z.string().trim().min(2).max(100).safeParse(formData.get('parentName'));
  if (!parentName.success || formData.get('agree') !== 'on') return;
  const given = await prisma.aiClassConsent.findFirst({ where: { studentId, scope: 'basic' }, select: { id: true } });
  if (!given) await prisma.aiClassConsent.create({ data: { studentId, parentName: parentName.data, scope: 'basic' } });
  revalidatePath('/student/ai-general');
}
