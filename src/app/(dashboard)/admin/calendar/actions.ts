'use server';

import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { pullGoogleChanges } from '@/lib/google-pull';
import { importTopic } from '@/lib/google-import';
import { classesChanged } from '@/lib/classes-changed';
import { logActivity } from '@/lib/activity';
import { linkMainEvent } from '@/lib/google-calendar';

/** Admin → Calendar opened or back in view: brings in what was changed in their Google Calendar. */
export async function pullMyGoogleCalendar() {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') return 0;
  return pullGoogleChanges(session.user.id);
}

/**
 * Admin: the ticked rows of "Import classes from Google" become classes in the batch picked for
 * each. A class already at that time in that batch is kept as it is (a cancelled or removed one
 * comes back, as with the schedule sheet), so importing twice adds nothing. No clash check and no
 * email, as with the sheet: clashes show on the calendar, and the reminders are the only messages.
 * In a main calendar each class keeps the very event it came from (linkMainEvent), so moving or
 * cancelling it here changes that event (that date only) and no copy is made beside it.
 */
export async function importGoogleClasses(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') throw new Error('Not authorized.');
  const me = session.user.id;
  const batches = new Map(
    (await prisma.batch.findMany({ where: { archivedAt: null }, select: { id: true, name: true, meetLink: true } })).map((b) => [b.id, b]),
  );
  const touched = new Set<string>();
  let added = 0;
  let skipped = 0;
  for (const i of formData.getAll('pick').map(String).slice(0, 3000)) {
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
    const eventId = String(formData.get(`event-${i}`) ?? '').slice(0, 1024);
    const takeEvent = (classId: string) => (eventId ? linkMainEvent(me, classId, { id: eventId, mine: true }) : Promise.resolve(false));
    const existing = await prisma.class.findFirst({ where: { batchId: batch.id, scheduledAt: at }, select: { id: true, status: true } });
    if (!existing) {
      await takeEvent((await prisma.class.create({ data: { batchId: batch.id, scheduledAt: at, ...data } })).id);
    } else if (existing.status === 'CANCELLED' || existing.status === 'REMOVED') {
      await prisma.class.update({
        where: { id: existing.id },
        data: { ...data, status: 'SCHEDULED', reminderSentAt: null, teacherWaRemindedAt: null, lastCallSentAt: null, lastCallWaAt: null },
      });
      await takeEvent(existing.id);
    } else {
      // Already a class: it only takes this event, in place of any copy AlmaEd made for it.
      if (existing.status === 'SCHEDULED' && (await takeEvent(existing.id))) touched.add(batch.id);
      skipped++;
      continue;
    }
    added++;
    touched.add(batch.id);
  }
  if (added) await logActivity('class', `Imported ${added} class${added === 1 ? '' : 'es'} from Google Calendar`);
  for (const batchId of touched) await classesChanged(batchId);
  redirect(`/admin/calendar?imported=${added}&skipped=${skipped}`);
}
