import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { calendarChanges, personalCalendarConfigured, watchCalendar } from '@/lib/google-calendar';
import { googleEdit } from '@/lib/calendar-plan';
import { moveClass } from '@/lib/class-move';
import { clashProblem } from '@/lib/class-clash';
import { classesChanged } from '@/lib/classes-changed';
import { sendClassInvite } from '@/lib/class-invite';
import { classLabel, logActivity } from '@/lib/activity';
import { formatIst } from '@/lib/ist';

/**
 * Google → AlmaEd: an admin moving or deleting a class in their "AlmaED classes" calendar moves or
 * cancels it here, as Admin → Calendar would: the teacher and students get the updated invite or
 * the cancellation, and every other calendar follows. A move AlmaEd wouldn't make (into the past,
 * onto a clash, all-day) is put back. Only admins' calendars: a teacher or student editing theirs
 * changes nothing. Runs when Google says the calendar changed (/api/google-calendar/push), when
 * admin opens or comes back to the calendar, and from the cron. Returns how many classes changed.
 */
export async function pullGoogleChanges(userId: string) {
  const admin = await prisma.user.findFirst({ where: { id: userId, role: 'ADMIN', isActive: true }, select: { id: true } });
  if (!admin || !personalCalendarConfigured()) return 0;
  const changes = await calendarChanges(userId).catch((err) => {
    console.error('[google-calendar] pull:', err);
    return null;
  });
  if (!changes?.length) return 0;

  const rows = await prisma.calendarEvent.findMany({ where: { userId, eventId: { in: changes.map((c) => c.eventId) } } });
  const touched = new Set<string>();
  let changed = 0;
  for (const change of changes) {
    const row = rows.find((r) => r.eventId === change.eventId);
    if (!row) continue; // not a class's event (one admin made there themselves)
    const cls = await prisma.class.findUnique({
      where: { id: row.classId },
      select: { id: true, batchId: true, slotId: true, status: true, scheduledAt: true, takenById: true, batch: { select: { archivedAt: true, teacherId: true } } },
    });
    const edit = googleEdit(change, row.updatedAt, cls && { ...cls, live: !cls.batch.archivedAt });
    if (!edit || !cls) continue;
    touched.add(cls.batchId);

    if (edit.kind === 'cancel') {
      const { count } = await prisma.class.updateMany({ where: { id: cls.id, status: 'SCHEDULED' }, data: { status: 'CANCELLED' } });
      if (!count) continue;
      await logActivity('class', `Cancelled ${await classLabel(cls.id)} (deleted in Google Calendar)`);
      await sendClassInvite(cls.id, 'cancelled');
      changed++;
      continue;
    }

    const clash = edit.kind === 'move' && (await clashProblem(cls.takenById ?? cls.batch.teacherId, cls.id, edit.to));
    if (edit.kind === 'restore' || clash) {
      // A blank hash makes the next push write AlmaEd's time back over the event.
      await prisma.calendarEvent.update({ where: { id: row.id }, data: { hash: '' } });
      if (clash) await logActivity('class', `Not moved ${await classLabel(cls.id)} from Google Calendar: ${clash}`);
      continue;
    }

    const was = await classLabel(cls.id);
    const movedId = await moveClass(cls, edit.to);
    // A weekly class moves as a new class: the event admin dragged stays, as the new class's.
    if (movedId !== cls.id) await prisma.calendarEvent.update({ where: { id: row.id }, data: { classId: movedId } }).catch(() => {});
    await logActivity('class', `Moved ${was} to ${formatIst(edit.to)} (in Google Calendar)`);
    await sendClassInvite(movedId, 'moved', cls.scheduledAt);
    changed++;
  }
  for (const batchId of touched) {
    await classesChanged(batchId);
    revalidatePath(`/admin/batches/${batchId}`);
  }
  return changed;
}

/** Cron: keeps each admin's calendar watched, and catches any change a Google call missed. */
export async function pullAllAdmins(origin: string) {
  const admins = await prisma.googleConnection.findMany({
    where: { calendarId: { not: null }, userId: { in: (await prisma.user.findMany({ where: { role: 'ADMIN', isActive: true }, select: { id: true } })).map((u) => u.id) } },
    select: { userId: true },
  });
  let changed = 0;
  for (const { userId } of admins) {
    await watchCalendar(userId, `${origin}/api/google-calendar/push`).catch((err) => console.error('[google-calendar] watch:', err));
    changed += await pullGoogleChanges(userId);
  }
  return changed;
}
