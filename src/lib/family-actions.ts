'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

/** Admin: put two students in one family (joining the family either is already in). */
export async function linkSiblings(formData: FormData) {
  if ((await auth())?.user.role !== 'ADMIN') return;
  const a = String(formData.get('a') ?? '');
  const b = String(formData.get('b') ?? '');
  if (!a || !b || a === b) return;
  const n = await prisma.user.count({ where: { id: { in: [a, b] }, role: 'STUDENT' } });
  if (n !== 2) return;
  const [fa, fb] = await Promise.all([prisma.familyMember.findUnique({ where: { studentId: a } }), prisma.familyMember.findUnique({ where: { studentId: b } })]);
  const familyId = fa?.familyId ?? fb?.familyId ?? randomUUID();
  // Both families become one when both were already linked to others.
  if (fa && fb && fa.familyId !== fb.familyId) await prisma.familyMember.updateMany({ where: { familyId: fb.familyId }, data: { familyId } });
  for (const studentId of [a, b]) await prisma.familyMember.upsert({ where: { studentId }, create: { studentId, familyId }, update: { familyId } });
  revalidatePath('/admin/students');
}

/** Admin: take a student out of their family. */
export async function unlinkSibling(formData: FormData) {
  if ((await auth())?.user.role !== 'ADMIN') return;
  await prisma.familyMember.deleteMany({ where: { studentId: String(formData.get('studentId') ?? '') } });
  revalidatePath('/admin/students');
}
