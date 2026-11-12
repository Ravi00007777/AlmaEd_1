'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const ROLES = ['STUDENT', 'TEACHER'];

export async function addOnboardingStep(formData: FormData) {
  if ((await auth())?.user.role !== 'ADMIN') return;
  const role = String(formData.get('role') ?? '');
  const text = String(formData.get('text') ?? '').trim().slice(0, 300);
  if (!ROLES.includes(role) || !text) return;
  const last = await prisma.onboardingStep.findFirst({ where: { role }, orderBy: { position: 'desc' }, select: { position: true } });
  await prisma.onboardingStep.create({ data: { role, text, position: (last?.position ?? 0) + 1 } });
  revalidatePath('/admin/onboarding');
}

export async function removeOnboardingStep(formData: FormData) {
  if ((await auth())?.user.role !== 'ADMIN') return;
  await prisma.onboardingStep.deleteMany({ where: { id: String(formData.get('id') ?? '') } });
  revalidatePath('/admin/onboarding');
}

/** Student or teacher ticks one of their own role's steps. */
export async function tickOnboardingStep(formData: FormData) {
  const session = await auth();
  const role = session?.user.role;
  if (role !== 'STUDENT' && role !== 'TEACHER') return;
  const step = await prisma.onboardingStep.findFirst({ where: { id: String(formData.get('stepId') ?? ''), role }, select: { id: true } });
  if (!step) return;
  await prisma.onboardingDone.upsert({
    where: { stepId_userId: { stepId: step.id, userId: session!.user.id } },
    create: { stepId: step.id, userId: session!.user.id },
    update: {},
  });
  revalidatePath(role === 'STUDENT' ? '/student' : '/teacher');
}
