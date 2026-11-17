'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logActivity } from '@/lib/activity';
import { teachesBatch } from '@/lib/co-teacher';
import { teacherRestrictions } from '@/lib/teacher-restrictions';
import { CREDIT_RULE_KEYS } from '@/lib/credits';

/**
 * Admin, or a teacher for their own students when admin allows it: adds a pack of classes to a
 * student, or with a minus number takes credits off (an adjustment, e.g. a late cancellation).
 */
export async function addCreditPack(formData: FormData) {
  const session = await auth();
  const role = session?.user.role;
  if (role !== 'ADMIN' && !(role === 'TEACHER' && (await teacherRestrictions()).credits)) return;
  const studentId = String(formData.get('studentId') ?? '');
  const classes = Number(formData.get('classes'));
  const note = String(formData.get('note') ?? '').trim().slice(0, 200) || null;
  if (!Number.isInteger(classes) || classes === 0 || classes < -50 || classes > 500) return;
  const mine = role === 'TEACHER' ? { batchMemberships: { some: { batch: { ...teachesBatch(session!.user.id), archivedAt: null } } } } : {};
  const s = await prisma.user.findFirst({ where: { id: studentId, role: 'STUDENT', ...mine }, select: { name: true } });
  if (!s) return;
  await prisma.creditPack.create({ data: { studentId, classes, note } });
  const what = classes > 0 ? `added ${classes} class credits for` : `took ${-classes} class credit${classes === -1 ? '' : 's'} off`;
  await logActivity('payment', `${role === 'TEACHER' ? session!.user.name : 'Admin'} ${what} ${s.name}${note ? ` (${note})` : ''}`);
  revalidatePath('/admin/credits');
  revalidatePath('/teacher');
}

/** Admin: Class credits → Credit rules (a ticked box is the rule on). */
export async function saveCreditRules(formData: FormData) {
  if ((await auth())?.user.role !== 'ADMIN') return;
  // Stored as the exceptions to the default, so no row means the old behaviour.
  const set = { [CREDIT_RULE_KEYS.noChargeAbsent]: !formData.get('chargeAbsent'), [CREDIT_RULE_KEYS.noChargeNotStarted]: !formData.get('chargeNotStarted'), [CREDIT_RULE_KEYS.familyAlert]: !!formData.get('familyAlert') };
  for (const [key, on] of Object.entries(set)) {
    if (on) await prisma.appSetting.upsert({ where: { key }, create: { key, value: '1' }, update: {} });
    else await prisma.appSetting.deleteMany({ where: { key } });
  }
  await logActivity('payment', 'Changed the class credit rules');
  revalidatePath('/admin/credits');
}
