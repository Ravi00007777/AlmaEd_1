'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { HIRING_STAGES, type HiringStage } from './stages';

export async function updateApplication(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') throw new Error('Not authorized.');
  const status = String(formData.get('status') ?? '') as HiringStage;
  if (!HIRING_STAGES.includes(status)) return;
  const notes = String(formData.get('notes') ?? '').trim().slice(0, 2000) || null;
  await prisma.mentorApplication.updateMany({ where: { id: String(formData.get('id') ?? '') }, data: { status, notes } });
  revalidatePath('/admin/hiring');
}
