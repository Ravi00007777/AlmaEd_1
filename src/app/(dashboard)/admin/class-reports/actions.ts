'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { FAMILY_SUMMARY_KEY } from '@/lib/class-reports';
import { AI_KEYS } from '@/lib/ai-settings';
import type { Review } from '@/lib/meet-notes';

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

/**
 * Admin reviews a class report (like Wise): flags that aren't true stop counting towards its band, a
 * note, and the time it was reviewed. Kept inside the analysis, so a new report (more audio) starts unreviewed.
 */
export async function reviewClassReport(formData: FormData) {
  if ((await auth())?.user.role !== 'ADMIN') return;
  const classId = String(formData.get('classId') ?? '');
  const tr = await prisma.classTranscript.findUnique({ where: { classId }, select: { analysis: true } });
  const a = tr?.analysis as Record<string, unknown> | null;
  if (!a) return;
  const notTrue = formData.getAll('notTrue').map(Number).filter((i) => Number.isInteger(i) && i >= 0 && i < 20);
  const note = String(formData.get('note') ?? '').trim().slice(0, 1000);
  const review: Review = { at: new Date().toISOString(), ...(note && { note }), ...(notTrue.length && { notTrue }) };
  await prisma.classTranscript.update({ where: { classId }, data: { analysis: { ...a, review } } });
  revalidatePath('/admin/class-reports');
}
