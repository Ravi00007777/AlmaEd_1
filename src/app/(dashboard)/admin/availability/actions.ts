'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { YMD } from '@/lib/availability';
import { logActivity } from '@/lib/activity';

export async function addHoliday(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') return;
  const date = String(formData.get('date') ?? '');
  const name = String(formData.get('name') ?? '').trim().slice(0, 80);
  if (!YMD.test(date) || !name) return;
  await prisma.holiday.upsert({ where: { date }, create: { date, name }, update: { name } });
  await logActivity('holiday', `Added holiday ${date}: ${name}`);
  revalidatePath('/admin/availability');
}

export async function removeHoliday(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') return;
  const h = await prisma.holiday.findUnique({ where: { id: String(formData.get('id') ?? '') } });
  if (!h) return;
  await prisma.holiday.delete({ where: { id: h.id } });
  await logActivity('holiday', `Removed holiday ${h.date}: ${h.name}`);
  revalidatePath('/admin/availability');
}
