'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// Admin's switches for what teachers may change. Each is an AppSetting, there only while on.
// scheduling and quizzes keep those with admin; credits lets teachers add class credits.
const KEYS = { scheduling: 'teacher.noScheduling', quizzes: 'teacher.noQuizzes', credits: 'teacher.addCredits' } as const;
export type Restriction = keyof typeof KEYS;

/** Which restrictions admin has switched on. */
export async function teacherRestrictions(): Promise<Record<Restriction, boolean>> {
  const on = new Set((await prisma.appSetting.findMany({ where: { key: { in: Object.values(KEYS) } }, select: { key: true } })).map((s) => s.key));
  return { scheduling: on.has(KEYS.scheduling), quizzes: on.has(KEYS.quizzes), credits: on.has(KEYS.credits) };
}

/** Admin: save the switches (a ticked box is on). */
export async function saveTeacherRestrictions(formData: FormData) {
  if ((await auth())?.user.role !== 'ADMIN') return;
  for (const [name, key] of Object.entries(KEYS)) {
    if (formData.get(name)) await prisma.appSetting.upsert({ where: { key }, create: { key, value: '1' }, update: {} });
    else await prisma.appSetting.deleteMany({ where: { key } });
  }
  revalidatePath('/admin/teachers');
}
