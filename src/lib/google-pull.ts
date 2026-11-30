import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { calendarChanges, personalCalendarConfigured, watchCalendar, type GoogleChange } from '@/lib/google-calendar';
import { MAIN, calendarWiped, googleEdit } from '@/lib/calendar-plan';
import { moveClass } from '@/lib/class-move';
import { clashProblem } from '@/lib/class-clash';
import { classesChanged } from '@/lib/classes-changed';
import { sendClassInvite } from '@/lib/class-invite';
import { classLabel, logActivity } from '@/lib/activity';
import { formatIst } from '@/lib/ist';
import { newClassFromGoogle } from '@/lib/google-import';

/**
 * Google → AlmaEd: an admin moving or deleting a class in their "AlmaED classes" calendar moves or
 * cancels it here, as Admin → Calendar would: the teacher and students get the updated invite or
 * the cancellation, and every other calendar follows. A new event they add there with a batch name in
 * its title becomes a class (addFromGoogle), except in a main calendar, which has the admin's own
 * events too: those come in with the import. A move AlmaEd wouldn't make (into the past,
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
  // A main calendar (the account's own, MAIN): AlmaEd never deletes a scheduled class's event there,
  // so a delete at any distance ahead is the admin's (googleEdit's window is unbounded).
  const main = (await prisma.googleConnection.findUnique({ where: { userId }, select: { calendarId: true } }))?.calendarId === MAIN;

  const rows = await prisma.calendarEvent.findMany({ where: { userId, eventId: { in: changes.map((c) => c.eventId) } } });
  const touched = new Set<string>();
  const fresh: GoogleChange[] = [];
  let changed = 0;
  // A whole calendar's events reported deleted is the calendar going, never a cancel (calendarWiped).
  const wiped = calendarWiped(changes, new Set(rows.map((r) => r.eventId)));
  let keptClasses = 0;
  for (const change of changes) {
    const row = rows.find((r) => r.eventId === change.eventId);
    if (!row) {
      // Not a class's event: one admin made there themselves, which may become a class (below).
      if (!change.cancelled) fresh.push(change);
      continue;
    }
    const cls = await prisma.class.findUnique({
      where: { id: row.classId },
      select: { id: true, batchId: true, slotId: true, status: true, scheduledAt: true, takenById: true, batch: { select: { archivedAt: true, teacherId: true } } },
    });
    const edit = googleEdit(change, cls && { ...cls, live: !cls.batch.archivedAt }, new Date(), main ? Infinity : undefined);
    if (!edit || !cls) continue;
    touched.add(cls.batchId);

    if (edit.kind === 'cancel' && wiped) {
      keptClasses++;
      continue;
    }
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
      // A blank hash makes the next push write AlmaEd's time back over the event. updateMany: the
      // row may be going right now (AlmaEd deleting the event itself).
      await prisma.calendarEvent.updateMany({ where: { id: row.id }, data: { hash: '' } });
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
  if (keptClasses) await logActivity('class', `Not cancelled: ${keptClasses} classes were deleted together in Google Calendar, which is the calendar going, not classes being cancelled. Cancel any that should be from AlmaEd.`);
  if (fresh.length && !main) changed += await addFromGoogle(userId, fresh, touched);
  for (const batchId of touched) {
    await classesChanged(batchId);
    revalidatePath(`/admin/batches/${batchId}`);
  }
  return changed;
}

/**
 * New events admin made in their "AlmaED classes" calendar: each becomes a class as adding one on
 * Admin → Calendar would (clash rules, an invite to the teacher and families). The event becomes
 * that class's own event there (a blank hash: the next push rewrites it like every class's), so
 * moving or deleting it later moves or cancels the class. Why one wasn't added goes to Activity;
 * fixing the event (say, adding the batch name to its title) tries again.
 */
async function addFromGoogle(userId: string, events: GoogleChange[], touched: Set<string>) {
  const conn = await prisma.googleConnection.findUnique({ where: { userId }, select: { calendarId: true } });
  if (!conn?.calendarId) return 0;
  const batches = await prisma.batch.findMany({ where: { archivedAt: null }, select: { id: true, name: true, meetLink: true, teacherId: true } });
  let added = 0;
  for (const e of events) {
    const add = newClassFromGoogle(e, batches);
    if (!add) continue;
    const notAdded = (why: string) => logActivity('class', `Not added from Google Calendar: "${e.title.slice(0, 80)}" (${why})`);
    if ('why' in add) {
      await notAdded(add.why);
      continue;
    }
    const { batch, scheduledAt, topic, meetLink } = add;
    if (await prisma.class.findFirst({ where: { batchId: batch.id, scheduledAt }, select: { id: true } })) {
      await notAdded(`${batch.name} already has a class then`);
      continue;
    }
    const clash = await clashProblem(batch.teacherId, null, scheduledAt);
    if (clash) {
      await notAdded(clash);
      continue;
    }
    const created = await prisma.class.create({ data: { batchId: batch.id, scheduledAt, topic, meetLink } });
    await prisma.calendarEvent.create({ data: { classId: created.id, userId, calendarId: conn.calendarId, eventId: e.eventId, hash: '' } });
    await logActivity('class', `Added a class from Google Calendar: ${batch.name}, ${formatIst(scheduledAt)}`);
    await sendClassInvite(created.id, 'new');
    touched.add(batch.id);
    added++;
  }
  return added;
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
