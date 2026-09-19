'use server';

import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { deactivateUser } from '@/lib/user-status';

// Typed by teachers as "#tag", so it is lowercase, short, and free of the relay's own keywords.
const TAG_RESERVED = ['result', 'list'];
export function normaliseTag(raw: string | undefined, name: string): string {
  const tag = (raw || name.split(/\s+/)[0]).toLowerCase().replace(/^#/, '');
  if (!/^[a-z0-9_-]{1,20}$/.test(tag)) throw new Error('Tag must be 1-20 letters, digits, - or _');
  if (TAG_RESERVED.includes(tag)) throw new Error(`#${tag} is reserved; pick another tag`);
  return tag;
}

const createStudentSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Enter a valid email'),
  phone: z.string().optional(),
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
    waTag: formData.get('waTag') || undefined,
    password: rawPassword ? rawPassword : undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }

  const { name, email, phone, password } = parsed.data;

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
    data: { name, email, phone, waTag, passwordHash, role: 'STUDENT', createdById: session.user.id },
  });

  redirect('/admin/students');
}

export async function removeStudent(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') return;

  const studentId = formData.get('studentId');
  if (typeof studentId !== 'string') return;

  await deactivateUser(studentId);
  revalidatePath('/admin/students');
}
