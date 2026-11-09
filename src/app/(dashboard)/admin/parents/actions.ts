'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { emailSignInLink } from '@/lib/parent-link';

async function requireAdmin() {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') throw new Error('Not authorized.');
}

const parentSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(120),
  phone: z.string().trim().max(20).optional(),
});

/** Adds a parent with their children (student accounts), and emails them a sign-in link. */
export async function createParent(_: unknown, formData: FormData): Promise<{ error?: string; ok?: boolean }> {
  await requireAdmin();
  const parsed = parentSchema.safeParse({ name: formData.get('name'), email: formData.get('email'), phone: formData.get('phone') || undefined });
  if (!parsed.success) return { error: 'Please enter a name and a valid email.' };
  if (await prisma.parent.findUnique({ where: { email: parsed.data.email } })) return { error: 'A parent with that email already exists.' };
  const studentIds = formData.getAll('studentIds').map(String);
  const students = await prisma.user.findMany({ where: { id: { in: studentIds }, role: 'STUDENT' }, select: { id: true } });
  const parent = await prisma.parent.create({
    data: { ...parsed.data, phone: parsed.data.phone || null, children: { create: students.map((s) => ({ studentId: s.id })) } },
  });
  if (formData.get('invite') === 'on') await emailSignInLink(parent);
  revalidatePath('/admin/parents');
  return { ok: true };
}

export async function linkChild(formData: FormData) {
  await requireAdmin();
  const parentId = String(formData.get('parentId') ?? '');
  const studentId = String(formData.get('studentId') ?? '');
  if (!(await prisma.user.findFirst({ where: { id: studentId, role: 'STUDENT' }, select: { id: true } }))) return;
  await prisma.parentChild.upsert({ where: { parentId_studentId: { parentId, studentId } }, create: { parentId, studentId }, update: {} });
  revalidatePath('/admin/parents');
}

/** Takes a child off a parent's account (the child's own account is untouched). */
export async function unlinkChild(formData: FormData) {
  await requireAdmin();
  await prisma.parentChild.deleteMany({ where: { parentId: String(formData.get('parentId') ?? ''), studentId: String(formData.get('studentId') ?? '') } });
  revalidatePath('/admin/parents');
}

export async function sendParentLink(formData: FormData) {
  await requireAdmin();
  const parent = await prisma.parent.findUnique({ where: { id: String(formData.get('parentId') ?? '') } });
  if (parent) await emailSignInLink(parent);
}
