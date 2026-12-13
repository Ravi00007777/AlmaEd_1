'use server';

import { redirect } from 'next/navigation';
import { PAST_DAYS } from '@/lib/google-import';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { classFromEvent, pullGoogleChanges } from '@/lib/google-pull';
import { classesChanged } from '@/lib/classes-changed';
import { logActivity } from '@/lib/activity';
import { liveBatch } from '@/lib/workspace';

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
 * In a main calendar each class keeps the very event it came from (classFromEvent), so moving or
 * cancelling it here changes that event (that date only) and no copy is made beside it.
 */
export async function importGoogleClasses(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') throw new Error('Not authorized.');
  const me = session.user.id;
  const batches = new Map(
    (await prisma.batch.findMany({ where: liveBatch(), select: { id: true, name: true, meetLink: true } })).map((b) => [b.id, b]),
  );
  const touched = new Set<string>();
  let added = 0;
  let skipped = 0;
  for (const i of formData.getAll('pick').map(String).slice(0, 3000)) {
    const batch = batches.get(String(formData.get(`batch-${i}`) ?? ''));
    const at = new Date(String(formData.get(`at-${i}`) ?? ''));
    // Past dates too, back to the Import list's window: classes that were only in Google then.
    if (!batch || Number.isNaN(at.getTime()) || at.getTime() < Date.now() - (PAST_DAYS + 1) * 864e5) {
      skipped++;
      continue;
    }
    const done = await classFromEvent(me, batch, at, {
      title: String(formData.get(`title-${i}`) ?? ''),
      meet: String(formData.get(`meet-${i}`) ?? ''),
      eventId: String(formData.get(`event-${i}`) ?? '').slice(0, 1024) || undefined,
    });
    if (done !== 'added') {
      if (done === 'linked') touched.add(batch.id);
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
