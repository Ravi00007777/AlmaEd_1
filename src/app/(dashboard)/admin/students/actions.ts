'use server';

import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { deactivateUser } from '@/lib/user-status';
import { addStudent, cleanPhone } from '@/lib/add-student';

export async function createStudent(_: unknown, formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') {
    return { error: 'Not authorized.' };
  }

  const rawPassword = formData.get('password');
  const error = await addStudent(
    {
      name: String(formData.get('name') ?? ''),
      email: String(formData.get('email') ?? ''),
      phone: String(formData.get('phone') ?? '') || undefined,
      parentPhone: String(formData.get('parentPhone') ?? '') || undefined,
      waTag: String(formData.get('waTag') ?? '') || undefined,
      password: rawPassword ? String(rawPassword) : undefined,
    },
    session.user.id,
  );
  if (error) return { error };

  redirect('/admin/students');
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
  redirect('/admin/students');
}
