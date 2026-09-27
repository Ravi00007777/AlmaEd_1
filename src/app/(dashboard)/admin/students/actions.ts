'use server';

import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { deactivateUser } from '@/lib/user-status';
import { normaliseTag } from '@/lib/wa-tag';

const createStudentSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Enter a valid email'),
  phone: z.string().optional(),
  parentPhone: z.string().optional(),
  waTag: z.string().optional(),
  // Optional: a student created without a password can only sign in with
  // "Continue with Google" using this exact email — admin's choice per
  // student depending on how they'll actually log in.
  password: z.string().min(8, 'Password must be at least 8 characters').optional(),
});

export async function createStudent(_: unknown, formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') {
    return { error: 'Not authorized.' };
  }

  const rawPassword = formData.get('password');
  const parsed = createStudentSchema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
    phone: formData.get('phone') || undefined,
    parentPhone: formData.get('parentPhone') || undefined,
    waTag: formData.get('waTag') || undefined,
    password: rawPassword ? rawPassword : undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }

  const { name, email, phone, password } = parsed.data;
  const parentPhone = parsed.data.parentPhone ? cleanPhone(parsed.data.parentPhone) : null;
  if (parentPhone === undefined) return { error: 'Enter the parent\'s number with its country code, e.g. +91 98765 43210.' };

  let waTag: string;
  try {
    waTag = normaliseTag(parsed.data.waTag, name);
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Invalid tag' };
  }
  if (await prisma.user.findUnique({ where: { waTag } })) {
    return { error: `Tag #${waTag} is already used by another student.` };
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return { error: 'An account with this email already exists.' };
  }

  const passwordHash = password ? await bcrypt.hash(password, 10) : null;

  await prisma.user.create({
    data: { name, email, phone, parentPhone, waTag, passwordHash, role: 'STUDENT', createdById: session.user.id },
  });

  redirect('/admin/students');
}

// Keeps "+91 98765 43210" readable but checks it's a real number: 10 digits (India, the
// relay adds 91) or 11-15 with a country code. undefined = not a usable number.
function cleanPhone(raw: string): string | undefined {
  const digits = raw.replace(/\D/g, '');
  if (digits.length !== 10 && (digits.length < 11 || digits.length > 15)) return undefined;
  return raw.trim();
}

/** Admin Students table: set or clear a student's parent number. */
export async function saveParentPhone(_: unknown, formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') return { error: 'Not authorized.' };
  const studentId = String(formData.get('studentId') ?? '');
  const raw = String(formData.get('parentPhone') ?? '').trim();
  const parentPhone = raw ? cleanPhone(raw) : null;
  if (parentPhone === undefined) return { error: 'Use a number with its country code, e.g. +91 98765 43210.' };

  const student = await prisma.user.findUnique({ where: { id: studentId }, select: { role: true } });
  if (student?.role !== 'STUDENT') return { error: 'Student not found.' };
  await prisma.user.update({ where: { id: studentId }, data: { parentPhone } });
  revalidatePath('/admin/students');
  return { error: undefined, saved: true };
}

export async function removeStudent(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') return;

  const studentId = formData.get('studentId');
  if (typeof studentId !== 'string') return;

  await deactivateUser(studentId);
  revalidatePath('/admin/students');
}
