'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { logActivity } from '@/lib/activity';
import { disconnectImport, importTopic } from '@/lib/google-import';

async function requireAdmin() {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') throw new Error('Not authorized.');
}

/**
 * Admin: the ticked rows of the Google Calendar preview become classes in the batch picked for
 * each. A class already at that time in that batch is kept as it is (a cancelled or removed one
 * comes back, as with the schedule sheet), so importing twice adds nothing. No email goes out:
 * the reminder 30 minutes before each class is the only message, as for every other class.
 */
export async function importGoogleClasses(formData: FormData) {
  await requireAdmin();
  const batches = new Map(
    (await prisma.batch.findMany({ where: { archivedAt: null }, select: { id: true, name: true, meetLink: true } })).map((b) => [b.id, b]),
  );
  let added = 0;
  let skipped = 0;
  for (const i of formData.getAll('pick').map(String).slice(0, 500)) {
    const batch = batches.get(String(formData.get(`batch-${i}`) ?? ''));
    const at = new Date(String(formData.get(`at-${i}`) ?? ''));
    if (!batch || Number.isNaN(at.getTime()) || at.getTime() <= Date.now()) {
      skipped++;
      continue;
    }
    const link = String(formData.get(`meet-${i}`) ?? '').trim().slice(0, 300);
    const data = {
      topic: importTopic(String(formData.get(`title-${i}`) ?? '').slice(0, 300), batch.name),
      meetLink: /^https:\/\/\S+$/.test(link) && link !== batch.meetLink ? link : null,
    };
    const existing = await prisma.class.findFirst({ where: { batchId: batch.id, scheduledAt: at }, select: { id: true, status: true } });
    if (!existing) {
      await prisma.class.create({ data: { batchId: batch.id, scheduledAt: at, ...data } });
      added++;
    } else if (existing.status === 'CANCELLED' || existing.status === 'REMOVED') {
      await prisma.class.update({
        where: { id: existing.id },
        data: { ...data, status: 'SCHEDULED', reminderSentAt: null, teacherWaRemindedAt: null, lastCallSentAt: null, lastCallWaAt: null },
      });
      added++;
    } else skipped++;
  }
  if (added) await logActivity('class', `Imported ${added} class${added === 1 ? '' : 'es'} from Google Calendar`);
  revalidatePath('/admin/calendar');
  redirect(`/admin/calendar?imported=${added}&skipped=${skipped}`);
}

export async function disconnectGoogleImport() {
  await requireAdmin();
  await disconnectImport();
  revalidatePath('/admin/calendar');
  redirect('/admin/calendar');
}
