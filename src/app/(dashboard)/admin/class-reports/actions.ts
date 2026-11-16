'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { FAMILY_SUMMARY_KEY } from '@/lib/class-reports';

/** Admin turns the family's short class summary email on or off. */
export async function setFamilySummary(formData: FormData) {
  if ((await auth())?.user.role !== 'ADMIN') return;
  if (formData.get('on') === 'on') await prisma.appSetting.upsert({ where: { key: FAMILY_SUMMARY_KEY }, create: { key: FAMILY_SUMMARY_KEY, value: 'on' }, update: { value: 'on' } });
  else await prisma.appSetting.deleteMany({ where: { key: FAMILY_SUMMARY_KEY } });
  revalidatePath('/admin/class-reports');
}
