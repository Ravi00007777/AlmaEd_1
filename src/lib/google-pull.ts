import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { calendarChanges, linkMainEvent, mainEventState, personalCalendarConfigured, personalEvents, watchCalendar, type GoogleChange, type GoogleEvent } from '@/lib/google-calendar';
import { MAIN, calendarWiped, drift, googleEdit, seriesOfEvent } from '@/lib/calendar-plan';
import { moveClass } from '@/lib/class-move';
import { clashProblem, clashesFor } from '@/lib/class-clash';
import { classesChanged } from '@/lib/classes-changed';
import { sendClassInvite } from '@/lib/class-invite';
import { classLabel, logActivity } from '@/lib/activity';
import { formatIst } from '@/lib/ist';
import { atIstTime, importTopic, mainEventBatch, movesByDay, newClassFromGoogle, newSeriesDates, seriesKey, seriesTimes } from '@/lib/google-import';

/**
 * Google → AlmaEd: an admin moving or deleting a class in their "AlmaED classes" calendar moves or
 * cancels it here, as Admin → Calendar would: the teacher and students get the updated invite or
 * the cancellation, and every other calendar follows. A new event they add there with a batch name in
 * its title becomes a class (addFromGoogle); in a main calendar, a new or changed event that is a
 * class's, and a repeating one ending or going cancels its dates (fromMain). A move AlmaEd wouldn't make (into the past,
 * onto a clash, all-day) is put back. Only admins' calendars: a teacher or student editing theirs
 * changes nothing. Runs when Google says the calendar changed (/api/google-calendar/push), when
 * admin opens or comes back to the calendar, and from the cron. Returns how many classes changed.
 */
export async function pullGoogleChanges(userId: string) {
  const admin = await prisma.user.findFirst({ where: { id: userId, role: 'ADMIN', isActive: true }, select: { id: true } });
  if (!admin || !personalCalendarConfigured()) return 0;
  return alone(`googlePull:${userId}`, () => pull(userId));
}

/**
 * One pull at a time per admin: two at once (Google calling twice, the cron) bringing in the same
 * new events would make each class twice. A pull that finds one running asks it to look again when
 * done, so no change waits for the next cron. The lease runs out by itself if a pull dies.
 */
async function alone(key: string, fn: () => Promise<number>) {
  const again = `${key}:again`;
  const until = String(Date.now() + 280e3);
  const got =
    (await prisma.appSetting.updateMany({ where: { key, value: { lt: String(Date.now()) } }, data: { value: until } })).count > 0 ||
    (await prisma.appSetting.create({ data: { key, value: until } }).then(() => true, () => false));
  if (!got) {
    await prisma.appSetting.upsert({ where: { key: again }, create: { key: again, value: '1' }, update: { value: '1' } });
    return 0;
  }
  let changed = 0;
  try {
    for (let round = 0; round < 5; round++) {
      await prisma.appSetting.deleteMany({ where: { key: again } });
      changed += await fn();
      if (!(await prisma.appSetting.count({ where: { key: again } }))) break;
    }
  } finally {
    await prisma.appSetting.updateMany({ where: { key, value: until }, data: { value: '0' } });
  }
  return changed;
}

// `given`: changes to apply instead of Google's list since the last look (the daily check).
async function pull(userId: string, given?: GoogleChange[]) {
  const changes =
    given ??
    (await calendarChanges(userId).catch((err) => {
      console.error('[google-calendar] pull:', err);
      return null;
    }));
  if (!changes?.length) return 0;
  // A main calendar (the account's own, MAIN): AlmaEd never deletes a scheduled class's event there,
  // so a delete at any distance ahead is the admin's (googleEdit's window is unbounded).
  const main = (await prisma.googleConnection.findUnique({ where: { userId }, select: { calendarId: true } }))?.calendarId === MAIN;

  const rows = await prisma.calendarEvent.findMany({ where: { userId, eventId: { in: changes.map((c) => c.eventId) } } });
  const touched = new Set<string>();
  const fresh: GoogleChange[] = [];
  const others: GoogleChange[] = [];
  let changed = 0;
  // A whole calendar's events reported deleted is the calendar going, never a cancel (calendarWiped).
  const wiped = calendarWiped(changes, new Set(rows.map((r) => r.eventId)));
  // A repeating event's own change in this same look (ended or deleted there): its dates are its,
  // cancelled together below (fromMain) with one Activity line, not one by one here.
  const seriesChanged = new Set(changes.filter((c) => !rows.some((r) => r.eventId === c.eventId)).map((c) => c.eventId));
  let keptClasses = 0;
  for (const change of changes) {
    const row = rows.find((r) => r.eventId === change.eventId);
    if (!row) {
      // Not a class's event: one admin made there themselves, which may become a class (below), or
      // in a main calendar a repeating one whose dates are classes.
      if (!change.cancelled) fresh.push(change);
      others.push(change);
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
    if (edit.kind === 'cancel' && main && seriesChanged.has(seriesOfEvent(change.eventId))) continue;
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
  if (others.length && main) changed += await fromMain(userId, others, touched);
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

// How far ahead a main calendar's events become classes, as the import. A repeating event's later
// dates come in as they enter the window (rollForward, daily).
export const IMPORT_DAYS = 365;

/**
 * Changed events in an admin's main calendar that aren't a class's own:
 * - A repeating one ended or deleted there: its dates that were classes and are gone from Google now
 *   are cancelled (Google reports only the series, not each date). Quietly, with one Activity line:
 *   an email per date would be dozens. One date deleted comes back as that date's own event (above).
 * - A new or changed one that is a class's (mainEventBatch: video link or AlmaEd people on it, batch
 *   from the title or from the guests' emails), every date of a repeating one, the next IMPORT_DAYS:
 *   each becomes a class keeping that very event, as the import does (classFromEvent), unless the
 *   teacher has another class within the hour. No email, as the import: the reminders and the
 *   teacher's and families' calendars carry it. Only the account's own events: one it was invited to
 *   can't be kept in step, so that one goes to Activity to import by hand.
 */
async function fromMain(userId: string, changes: GoogleChange[], touched: Set<string>) {
  const now = new Date();
  const end = new Date(now.getTime() + IMPORT_DAYS * 864e5);
  const events = await personalEvents(userId, now, end);
  if (!events) return 0;
  const ids = new Set(changes.map((c) => c.eventId));
  const live = new Set(events.map((e) => e.id));
  let changed = 0;

  // An instance's id is its series' id + "_" + its start (missingEvents in calendar-plan.ts).
  const dates = await prisma.calendarEvent.findMany({
    where: { userId, calendarId: MAIN, OR: [...ids].map((id) => ({ eventId: { startsWith: `${id}_` } })) },
    select: { eventId: true, classId: true },
  });
  const gone = await prisma.class.findMany({
    where: {
      id: { in: dates.filter((d) => !live.has(d.eventId)).map((d) => d.classId) },
      status: 'SCHEDULED',
      // A day's margin at the window's end, where a date may be just past what was listed.
      scheduledAt: { gt: now, lt: new Date(end.getTime() - 864e5) },
    },
    select: { id: true, batchId: true, scheduledAt: true, batch: { select: { name: true } } },
  });
  // Dates of a series whose time changed come back below under new ids: those classes move.
  const takeMove = movesByDay(gone);
  const moved = new Map<string, number>();
  const movedIds = new Set<string>();
  const linked = new Set((await prisma.calendarEvent.findMany({ where: { userId }, select: { eventId: true } })).map((r) => r.eventId));
  const batches = (
    await prisma.batch.findMany({
      where: { archivedAt: null },
      select: {
        id: true,
        name: true,
        meetLink: true,
        teacherId: true,
        teacher: { select: { email: true, altEmails: true } },
        students: { select: { student: { select: { email: true, altEmails: true } } } },
      },
    })
  ).map((b) => ({ ...b, emails: [b.teacher.email, ...b.teacher.altEmails, ...b.students.flatMap((s) => [s.student.email, ...s.student.altEmails])] }));
  const added = new Map<string, number>();
  const notAdded = new Map<string, number>();
  for (const e of events) {
    if (!(ids.has(e.id) || (e.series && ids.has(e.series))) || e.allDay || e.classId || linked.has(e.id) || e.start <= now) continue;
    const pick = mainEventBatch(e, batches);
    if (!pick) continue;
    // The same class at its new time, when nothing else of that batch is there already.
    const to = 'batch' in pick && e.mine ? pick.batch : null;
    const moveId = to ? takeMove(to.id, e.start) : undefined;
    if (to && moveId && !(await prisma.class.findFirst({ where: { batchId: to.id, scheduledAt: e.start }, select: { id: true } }))) {
      await moveToEvent(userId, moveId, e.start, e.id);
      movedIds.add(moveId);
      moved.set(to.name, (moved.get(to.name) ?? 0) + 1);
      touched.add(to.id);
      continue;
    }
    const why =
      'why' in pick
        ? pick.why
        : !e.mine
          ? 'you were invited to it, so import it by hand on Admin → Calendar'
          : await classFromEvent(userId, pick.batch, e.start, { title: e.title, meet: e.meet, eventId: e.id }, pick.batch.teacherId).then((r) => {
              if (r === 'added') added.set(pick.batch.name, (added.get(pick.batch.name) ?? 0) + 1);
              if (r !== 'clash') touched.add(pick.batch.id);
              return r === 'clash' ? `${pick.batch.name}: the teacher has another class within an hour` : null;
            });
    if (why) notAdded.set(`"${e.title.slice(0, 80)}" (${why})`, (notAdded.get(`"${e.title.slice(0, 80)}" (${why})`) ?? 0) + 1);
  }
  for (const [name, n] of moved) await logActivity('class', `Moved ${n} class${n === 1 ? '' : 'es'} of ${name} to their new time in Google Calendar`);
  // What's left of the gone dates: the repeating event was ended or deleted there. Many repeating
  // events at once is the calendar going (as calendarWiped), so none is cancelled.
  const left = gone.filter((c) => !movedIds.has(c.id));
  const seriesOfClass = new Map(dates.map((d) => [d.classId, seriesOfEvent(d.eventId)]));
  const goneSeries = new Set(left.map((c) => seriesOfClass.get(c.id)));
  if (goneSeries.size > 3) {
    await logActivity('class', `Not cancelled: ${left.length} classes of ${goneSeries.size} repeating events went from Google Calendar together, which is the calendar going, not classes being cancelled. Cancel any that should be from AlmaEd.`);
    left.length = 0;
  }
  for (const batchId of new Set(left.map((c) => c.batchId))) {
    const these = left.filter((c) => c.batchId === batchId);
    const { count } = await prisma.class.updateMany({ where: { id: { in: these.map((c) => c.id) }, status: 'SCHEDULED' }, data: { status: 'CANCELLED' } });
    if (!count) continue;
    await logActivity('class', `Cancelled ${count} class${count === 1 ? '' : 'es'} of ${these[0]!.batch.name}: their repeating event was ended or deleted in Google Calendar`);
    touched.add(batchId);
    changed += count;
  }
  for (const [name, n] of added) await logActivity('class', `Added ${n} class${n === 1 ? '' : 'es'} to ${name} from Google Calendar`);
  for (const [what, n] of notAdded) await logActivity('class', `Not added from Google Calendar: ${what}${n > 1 ? `, ${n} dates` : ''}`);
  return changed + [...added.values(), ...moved.values()].reduce((a, b) => a + b, 0);
}

/**
 * A class following its repeating event to a new time in an admin's main calendar: it keeps its id
 * (topic, notes, attendance) and takes the date's new event. Quiet, as series changes are: no email
 * per date. Off its weekly slot, which no longer says when it is; its reminders go again for the
 * new time. A blank hash makes the next push mark the new event as this class's.
 */
async function moveToEvent(userId: string, classId: string, at: Date, eventId: string) {
  await prisma.class.update({ where: { id: classId }, data: { scheduledAt: at, slotId: null, reminderSentAt: null, teacherWaRemindedAt: null, lastCallSentAt: null, lastCallWaAt: null } });
  await prisma.calendarEvent.updateMany({ where: { classId, userId, calendarId: MAIN }, data: { eventId, hash: '' } });
}

/**
 * An event in an admin's main calendar becoming a class in `batch` at `at`: the import, and new
 * events there by themselves (fromMain). The class keeps that very event (linkMainEvent), so moving
 * or cancelling either moves or cancels both and no copy is made. A class already at that time in
 * that batch is kept (a cancelled or removed one comes back, as with the sheet), so nothing is ever
 * added twice. clashFor: a teacher, to add nothing within an hour of their other classes.
 */
export async function classFromEvent(
  userId: string,
  batch: { id: string; name: string; meetLink: string },
  at: Date,
  e: { title: string; meet?: string | null; eventId?: string },
  clashFor?: string,
): Promise<'added' | 'linked' | 'kept' | 'clash'> {
  const link = (e.meet ?? '').trim().slice(0, 300);
  const data = {
    topic: importTopic(e.title.slice(0, 300), batch.name),
    meetLink: /^https:\/\/\S+$/.test(link) && link !== batch.meetLink ? link : null,
  };
  const take = (classId: string) => (e.eventId ? linkMainEvent(userId, classId, { id: e.eventId, mine: true }) : Promise.resolve(false));
  const existing = await prisma.class.findFirst({ where: { batchId: batch.id, scheduledAt: at }, select: { id: true, status: true } });
  if (!existing) {
    if (clashFor && (await clashesFor(clashFor, null, at)).length) return 'clash';
    await take((await prisma.class.create({ data: { batchId: batch.id, scheduledAt: at, ...data } })).id);
    return 'added';
  }
  if (existing.status === 'CANCELLED' || existing.status === 'REMOVED') {
    if (clashFor && (await clashesFor(clashFor, existing.id, at)).length) return 'clash';
    await prisma.class.update({
      where: { id: existing.id },
      data: { ...data, status: 'SCHEDULED', reminderSentAt: null, teacherWaRemindedAt: null, lastCallSentAt: null, lastCallWaAt: null },
    });
    await take(existing.id);
    return 'added';
  }
  // Already a class: it only takes this event, in place of any copy AlmaEd made for it.
  return existing.status === 'SCHEDULED' && (await take(existing.id)) ? 'linked' : 'kept';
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
    changed += await rollForward(userId).catch((err) => {
      console.error('[google-calendar] roll forward:', err);
      return 0;
    });
  }
  return changed;
}

/**
 * Cron, once a day (IST): a repeating event's dates coming inside the IMPORT_DAYS window become
 * classes, in the batch its earlier dates are classes of. Without it a series' dates past the first
 * import's year only came in when admin next edited the event. Only adds: a time the batch already
 * has a class at (even a cancelled or removed one) is left alone; no clash check, as the import that
 * brought the series in; no email, as the import. A failed Google call tries again next run.
 */
export async function rollForward(userId: string) {
  const key = `googleRoll:${userId}`;
  const today = new Date(Date.now() + 330 * 60e3).toISOString().slice(0, 10);
  const rolled = async () => (await prisma.appSetting.findUnique({ where: { key } }))?.value === today;
  if (await rolled()) return 0;
  return alone(`googlePull:${userId}`, async () => {
    // A push that came in meanwhile asks the lease to look again: that is a pull, not a second roll.
    if (await rolled()) return pull(userId);
    const now = new Date();
    const events = await personalEvents(userId, now, new Date(now.getTime() + IMPORT_DAYS * 864e5));
    if (!events) return 0;
    const rows = await prisma.calendarEvent.findMany({ where: { userId }, select: { eventId: true, classId: true, calendarId: true } });
    // A date's id is its series' id + "_" + its start (a series split in Google keeps a "_R…" id).
    const DATE = /_\d{8}(T\d{6}Z)?$/;
    const dated = rows.filter((r) => r.calendarId === MAIN && DATE.test(r.eventId));
    const classes = await prisma.class.findMany({ where: { id: { in: dated.map((r) => r.classId) }, batch: { archivedAt: null } }, select: { id: true, batchId: true, status: true, scheduledAt: true } });
    const batchOf = new Map(classes.map((c) => [c.id, c.batchId]));
    // The time each series' upcoming classes are at: AlmaEd's, if admin moved the series here.
    const seriesOf = new Map(dated.map((r) => [r.classId, r.eventId.replace(DATE, '')]));
    const timeOf = seriesTimes(classes.filter((c) => c.status === 'SCHEDULED' && c.scheduledAt > now).map((c) => ({ series: seriesOf.get(c.id)!, at: c.scheduledAt })));
    const seriesBatch = new Map<string, string>();
    for (const r of dated) {
      const batchId = batchOf.get(r.classId);
      if (batchId) seriesBatch.set(r.eventId.replace(DATE, ''), batchId);
    }
    const batches = new Map(
      (await prisma.batch.findMany({ where: { id: { in: [...new Set(seriesBatch.values())] } }, select: { id: true, name: true, meetLink: true } })).map((b) => [b.id, b]),
    );
    const added = new Map<string, number>();
    const notAdded = new Map<string, number>();
    const skip = (why: string) => notAdded.set(why, (notAdded.get(why) ?? 0) + 1);
    for (const { batchId, series, e } of newSeriesDates(events, seriesBatch, new Set(rows.map((r) => r.eventId)), now)) {
      const batch = batches.get(batchId);
      // A blank hash on the new link makes the next push write this time into the date's event.
      const time = timeOf(series, e.start);
      const at = time ? atIstTime(e.start, time) : e.start;
      if (!batch) continue;
      if (await prisma.class.findFirst({ where: { batchId, scheduledAt: at }, select: { id: true } })) {
        skip(`${batch.name}: a class is already at ${formatIst(at)}`);
        continue;
      }
      const done = await classFromEvent(userId, batch, at, { title: e.title, meet: e.meet, eventId: e.id });
      if (done === 'added') added.set(batchId, (added.get(batchId) ?? 0) + 1);
      else skip(`${batch.name}, ${formatIst(at)}: ${done}`);
    }
    // Dates of the batches' repeating events that look new but weren't taken: why, so a quiet miss shows.
    const missed = events.filter((e) => {
      const s = seriesKey(e);
      return s && seriesBatch.has(s) && !e.allDay && e.start > now && !rows.some((r) => r.eventId === e.id) && !(e.mine && !e.classId);
    });
    for (const e of missed) skip(`"${e.title.slice(0, 60)}" ${formatIst(e.start)}: ${e.mine ? 'marked as another class' : 'you were invited to it'}`);
    for (const [why, n] of notAdded) await logActivity('class', `Daily check, new date of a repeating event not added: ${why}${n > 1 ? ` (${n})` : ''}`);
    for (const [batchId, n] of added) {
      await logActivity('class', `Added ${n} class${n === 1 ? '' : 'es'} to ${batches.get(batchId)!.name} from Google Calendar (new dates of its repeating event)`);
      await classesChanged(batchId);
      revalidatePath(`/admin/batches/${batchId}`);
    }
    const fixed = await dailyCheck(userId, events, now);
    await prisma.appSetting.upsert({ where: { key }, create: { key, value: today }, update: { value: today } });
    return [...added.values()].reduce((a, b) => a + b, fixed);
  });
}

/**
 * Once a day (with rollForward): every upcoming class's event in the admin's main calendar, compared
 * with the class. A change the pull missed (Google moves its sync token on before AlmaEd applies the
 * changes, so one failing part way loses the rest) is applied now, by the pull's own rules (googleEdit:
 * a date dragged there moves the class, a deleted one cancels it, too many deleted at once cancels
 * nothing). Where Google still has the time AlmaEd last wrote but the class has moved since, the next
 * push writes it again. An event missing from the list is read on its own first: deleted, or moved
 * outside it. Returns how many classes changed.
 */
async function dailyCheck(userId: string, events: GoogleEvent[], now: Date) {
  const end = new Date(now.getTime() + (IMPORT_DAYS - 1) * 864e5);
  const rows = await prisma.calendarEvent.findMany({ where: { userId, calendarId: MAIN }, select: { id: true, classId: true, eventId: true } });
  const classes = new Map(
    (await prisma.class.findMany({ where: { id: { in: rows.map((r) => r.classId) }, status: 'SCHEDULED', scheduledAt: { gt: now, lt: end }, batch: { archivedAt: null } }, select: { id: true, scheduledAt: true } })).map((c) => [c.id, c]),
  );
  const byId = new Map(events.map((e) => [e.id, e]));
  const differ: GoogleChange[] = [];
  const rewrite: string[] = [];
  for (const r of rows) {
    const cls = classes.get(r.classId);
    if (!cls) continue;
    const e = byId.get(r.eventId);
    const change = e
      ? { eventId: r.eventId, cancelled: false, start: e.start, stamp: e.stamp ?? null, title: e.title, meet: e.meet, repeating: Boolean(e.series) }
      : await mainEventState(userId, r.eventId);
    const kind = change ? drift(change, cls.scheduledAt) : 'same';
    if (kind === 'rewrite') rewrite.push(r.id);
    if (kind === 'apply') differ.push(change!);
  }
  if (rewrite.length) await prisma.calendarEvent.updateMany({ where: { id: { in: rewrite } }, data: { hash: '' } });
  if (!differ.length) return 0;
  const changed = await pull(userId, differ);
  await logActivity('class', `Daily check: ${differ.length} class${differ.length === 1 ? '' : 'es'} differed from Google Calendar (a change the sync missed), ${changed} brought in line`);
  return changed;
}
