'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { FAMILY_SUMMARY_KEY } from '@/lib/class-reports';
import { AI_KEYS } from '@/lib/ai-settings';

/** Admin turns the family's short class summary email on or off. */
export async function setFamilySummary(formData: FormData) {
  if ((await auth())?.user.role !== 'ADMIN') return;
  if (formData.get('on') === 'on') await prisma.appSetting.upsert({ where: { key: FAMILY_SUMMARY_KEY }, create: { key: FAMILY_SUMMARY_KEY, value: 'on' }, update: { value: 'on' } });
  else await prisma.appSetting.deleteMany({ where: { key: FAMILY_SUMMARY_KEY } });
  revalidatePath('/admin/class-reports');
}

/** Admin: Class reports → AI settings. */
export async function saveAiSettings(formData: FormData) {
  if ((await auth())?.user.role !== 'ADMIN') return;
  const prompt = String(formData.get('reportPrompt') ?? '').trim().slice(0, 1000);
  const values: Record<string, string | null> = {
    [AI_KEYS.reportPrompt]: prompt || null,
    [AI_KEYS.noAutoTitles]: formData.get('autoTitles') ? null : '1',
    [AI_KEYS.shareNotes]: formData.get('shareNotes') ? '1' : null,
  };
  for (const [key, value] of Object.entries(values)) {
    if (value === null) await prisma.appSetting.deleteMany({ where: { key } });
    else await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  }
  revalidatePath('/admin/class-reports');
}
