'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ACTIVITY_LABELS, parseWeights, POINTS, type Weights } from '@/lib/leaderboard';

const KEY = 'leaderboard.points';

/** The points each activity is worth: admin's, else the defaults. */
export async function pointWeights(): Promise<Weights> {
  return parseWeights((await prisma.appSetting.findUnique({ where: { key: KEY } }))?.value);
}

/** Admin: save the points form (empty or invalid boxes keep the default). */
export async function savePointWeights(formData: FormData) {
  if ((await auth())?.user.role !== 'ADMIN') return;
  const value = JSON.stringify(parseWeights(JSON.stringify(Object.fromEntries(Object.keys(ACTIVITY_LABELS).map((k) => [k, Number(formData.get(k))])))));
  if (value === JSON.stringify(POINTS)) await prisma.appSetting.deleteMany({ where: { key: KEY } });
  else await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
  revalidatePath('/admin/students');
  revalidatePath('/student');
}
