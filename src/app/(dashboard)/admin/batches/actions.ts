'use server';

import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { sendEmails } from '@/lib/notify';
import { ownEmails, parseEmails, substituteOf } from '@/lib/batch-emails';
import { classEnded } from '@/lib/class-status';
import { CalendarLimitError, CalendarReconnectError, connectedEmail, syncCalendar } from '@/lib/google-calendar';
import { classesChanged } from '@/lib/classes-changed';
import { sendClassInvite } from '@/lib/class-invite';
import { studentWelcome, teacherWelcome } from '@/lib/email-templates';
import { whatsappInstructions } from '@/lib/wa-relay';
import { isGroupInviteLink, linkExistingGroup, requestNewGroup } from '@/lib/wa-group-link';
import { isDriveLink } from '@/lib/drive-link';
import { topUpWeeklyClasses } from '@/lib/weekly-classes';
import { moveClass } from '@/lib/class-move';
import { clashProblem } from '@/lib/class-clash';
import { WEEKDAYS } from '@/lib/weekly-occurrences';
import { parseSchedule, sheetCsvUrl } from '@/lib/schedule-sheet';
import { classLabel, logActivity } from '@/lib/activity';
import { formatIst } from '@/lib/ist';
import { quietCancel } from '@/lib/class-alerts';
import { MAIN } from '@/lib/calendar-plan';
import { atIstTime } from '@/lib/google-import';
import { adminWorkspace, WORKSPACES } from '@/lib/workspace';

async function requireAdmin() {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') throw new Error('Not authorized.');
  return session;
}

/** Emails a batch's teacher and students. Best-effort, like sendEmails itself. */
async function emailBatch(batchId: string, subject: string, html: string) {
  const batch = await prisma.batch.findUnique({
    where: { id: batchId },
    select: {
      teacher: { select: { email: true, altEmails: true } },
      students: { select: { student: { select: { email: true, altEmails: true } } } },
    },
  });
  if (batch) await sendEmails([batch.teacher, ...batch.students.map((s) => s.student)], subject, html);
}

// https only: the link is rendered as an href, so javascript: URLs must not pass.
const meetLinkSchema = z.string().url('Enter a valid class link (Google Meet or Zoom)').startsWith('https://', 'Enter a valid class link (Google Meet or Zoom)');

const createBatchSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  teacherId: z.string().min(1, 'Pick a teacher'),
  meetLink: meetLinkSchema,
  scheduleNote: z.string().optional(),
  studentIds: z.array(z.string()).min(1, 'Pick at least one student'),
});

export async function createBatch(_: unknown, formData: FormData) {
  await requireAdmin();

  const parsed = createBatchSchema.safeParse({
    name: formData.get('name'),
    teacherId: formData.get('teacherId'),
    meetLink: formData.get('meetLink'),
    scheduleNote: formData.get('scheduleNote') || undefined,
    studentIds: formData.getAll('studentIds'),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }

  const { name, teacherId, meetLink, scheduleNote, studentIds } = parsed.data;

  const batch = await prisma.batch.create({
    data: {
      name,
      teacherId,
      meetLink,
      scheduleNote,
      waReminders: true,
      // Made on the Zoom dashboard: a Zoom batch there (lib/workspace.ts).
      workspace: adminWorkspace(),
      platform: WORKSPACES[adminWorkspace()].platform,
      students: { create: studentIds.map((studentId) => ({ studentId })) },
    },
  });

  const recipients = await prisma.user.findMany({
    where: { id: { in: [teacherId, ...studentIds] } },
    select: { name: true, email: true, altEmails: true, role: true },
  });
  const students = recipients.filter((r) => r.role === 'STUDENT');
  const note = (await prisma.appSetting.findUnique({ where: { key: 'email.welcomeNote' } }))?.value;

  // A welcome in the team's own words, one per reader. Teachers and students are told different
  // WhatsApp numbers: each side only ever sees its own.
  for (const person of recipients) {
    const mail =
      person.role === 'TEACHER'
        ? teacherWelcome(person.name, students.map((s) => s.name), name, scheduleNote ?? null, meetLink)
        : studentWelcome(person.name, name, scheduleNote ?? null, meetLink, note);
    await sendEmails([person], mail.subject, mail.html + whatsappInstructions(person.role === 'TEACHER' ? 'TEACHER' : 'STUDENT'));
  }

  redirect(`/admin/batches/${batch.id}`);
}

/** Admin batch page: ask the relay to make a new WhatsApp group for one student. */
export async function createStudentGroup(formData: FormData) {
  await requireAdmin();
  const batchId = String(formData.get('batchId') ?? '');
  const studentId = String(formData.get('studentId') ?? '');
  const batch = await prisma.batch.findUnique({ where: { id: batchId }, select: { teacherId: true } });
  if (!batch) return;
  await requestNewGroup(batch.teacherId, studentId);
  revalidatePath(`/admin/batches/${batchId}`);
}

/** Admin batch page: switch one student's WhatsApp group to one they already have. */
export async function linkStudentGroup(_: unknown, formData: FormData) {
  await requireAdmin();
  const batchId = String(formData.get('batchId') ?? '');
  const studentId = String(formData.get('studentId') ?? '');
  const link = String(formData.get('link') ?? '').trim();
  if (!isGroupInviteLink(link)) {
    return { error: 'Paste the group invite link: https://chat.whatsapp.com/… (Group info → Invite via link).' };
  }
  const batch = await prisma.batch.findUnique({ where: { id: batchId }, select: { teacherId: true } });
  if (!batch) return { error: 'Batch not found.' };
  await linkExistingGroup(batch.teacherId, studentId, link);
  revalidatePath(`/admin/batches/${batchId}`);
  return { error: undefined, saved: true };
}

/**
 * Admin batch page: rename the batch. The relay (almaed repo) notices the name no longer matches
 * WaConversation.groupName and renames the WhatsApp groups it made (never an existing group).
 */
export async function renameBatch(_: unknown, formData: FormData) {
  await requireAdmin();
  const batchId = String(formData.get('batchId') ?? '');
  const name = String(formData.get('name') ?? '').trim();
  if (!name) return { error: 'Name is required', saved: false };
  // WhatsApp caps a group subject at 100 characters.
  if (name.length > 100) return { error: 'Keep the name to 100 characters (WhatsApp group name limit).', saved: false };

  const updated = await prisma.batch.updateMany({ where: { id: batchId }, data: { name } });
  if (updated.count === 0) return { error: 'Batch not found.', saved: false };

  revalidatePath('/admin/batches');
  revalidatePath(`/admin/batches/${batchId}`);
  revalidatePath('/teacher', 'layout');
  revalidatePath('/student', 'layout');
  return { error: undefined, saved: true };
}

/**
 * Admin batch page: remove the batch. It is archived, not deleted (hidden everywhere, data kept),
 * and its students' WhatsApp groups are flagged for the relay to empty and leave.
 */
export async function removeBatch(formData: FormData) {
  await requireAdmin();
  const batchId = String(formData.get('batchId') ?? '');
  const batch = await prisma.batch.findUnique({
    where: { id: batchId },
    select: { teacherId: true, students: { select: { studentId: true } } },
  });
  if (!batch) return;
  await prisma.$transaction([
    prisma.batch.update({ where: { id: batchId }, data: { archivedAt: new Date() } }),
    prisma.waConversation.updateMany({
      where: { teacherId: batch.teacherId, studentId: { in: batch.students.map((s) => s.studentId) } },
      data: { removeGroup: true },
    }),
  ]);
  revalidatePath('/admin', 'layout');
  revalidatePath('/teacher', 'layout');
  revalidatePath('/student', 'layout');
  redirect('/admin/batches');
}

const weeklySlotSchema = z.object({
  batchId: z.string().min(1),
  weekday: z.coerce.number().int().min(0).max(6),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Pick a time'),
});

/** Admin batch page: add a repeating weekly class; its next few weeks are created at once. */
export async function addWeeklySlot(_: unknown, formData: FormData) {
  await requireAdmin();
  const parsed = weeklySlotSchema.safeParse({
    batchId: formData.get('batchId'),
    weekday: formData.get('weekday'),
    time: formData.get('time'),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  const { batchId, weekday, time } = parsed.data;

  const exists = await prisma.weeklySlot.findUnique({ where: { batchId_weekday_time: { batchId, weekday, time } } });
  if (exists) return { error: `This batch already has a class every ${WEEKDAYS[weekday]} at ${time}.` };

  await prisma.weeklySlot.create({ data: { batchId, weekday, time } });
  await topUpWeeklyClasses(batchId);
  revalidatePath(`/admin/batches/${batchId}`);
  return { error: undefined };
}

/** Stops a weekly class: its upcoming classes are removed; past ones stay in the history. */
export async function removeWeeklySlot(formData: FormData) {
  await requireAdmin();
  const slotId = String(formData.get('slotId') ?? '');
  const slot = await prisma.weeklySlot.findUnique({ where: { id: slotId }, select: { batchId: true } });
  if (!slot) return;
  await prisma.$transaction([
    prisma.class.deleteMany({ where: { slotId, scheduledAt: { gt: new Date() }, status: 'SCHEDULED' } }),
    prisma.weeklySlot.delete({ where: { id: slotId } }),
  ]);
  revalidatePath(`/admin/batches/${slot.batchId}`);
}

const groupLinksSchema = z.object({
  batchId: z.string().min(1),
  meetLink: meetLinkSchema,
  scheduleSheetLink: z
    .string()
    .trim()
    .refine((v) => !v || sheetCsvUrl(v) !== null, 'The schedule must be a Google Sheets link (https://docs.google.com/spreadsheets/d/…).'),
  driveLink: z
    .string()
    .trim()
    .refine((v) => !v || isDriveLink(v), 'Assignment and notes docs must be a Google Drive/Docs link.'),
});

/**
 * Admin batch page: the batch's three links - Google Meet, class & assignment schedule sheet,
 * and assignment/notes docs. They make up the student WhatsApp group's description, which the
 * relay (almaed repo) rewrites within a minute of a change.
 */
export async function updateGroupLinks(_: unknown, formData: FormData) {
  await requireAdmin();
  const parsed = groupLinksSchema.safeParse({
    batchId: formData.get('batchId'),
    meetLink: formData.get('meetLink'),
    scheduleSheetLink: formData.get('scheduleSheetLink') ?? '',
    driveLink: formData.get('driveLink') ?? '',
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input', saved: false };

  const { batchId, meetLink, scheduleSheetLink, driveLink } = parsed.data;
  const before = await prisma.batch.findUnique({ where: { id: batchId }, select: { meetLink: true, name: true } });
  if (!before) return { error: 'Batch not found.', saved: false };

  await prisma.batch.update({
    where: { id: batchId },
    data: { meetLink, scheduleSheetLink: scheduleSheetLink || null, driveLink: driveLink || null },
  });

  // Everyone joins by the Meet link, so an unannounced change means missed classes.
  if (before.meetLink !== meetLink) {
    await emailBatch(
      batchId,
      `New class link for ${before.name}`,
      `<p>The class link for <strong>${before.name}</strong> has changed. Use this link from now on:</p>
       <p><a href="${meetLink}">${meetLink}</a></p>`,
    );
  }

  revalidatePath(`/admin/batches/${batchId}`);
  revalidatePath(`/teacher/batches/${batchId}`);
  revalidatePath(`/student/batches/${batchId}`);
  return { error: undefined, saved: true };
}

/**
 * Admin: one new Meet link for the whole batch. Every class of the batch (weekly, one-off or from
 * the sheet) drops its own link and uses this one, so no class keeps the old link. Emailed like any
 * Meet link change; Google Calendar picks it up on its next sync.
 */
export async function setMeetLinkForAllClasses(_: unknown, formData: FormData) {
  await requireAdmin();
  const batchId = String(formData.get('batchId') ?? '');
  const parsed = meetLinkSchema.safeParse(String(formData.get('meetLink') ?? '').trim());
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Enter a valid Meet link', changed: undefined };
  const meetLink = parsed.data;
  const before = await prisma.batch.findUnique({ where: { id: batchId }, select: { meetLink: true, name: true } });
  if (!before) return { error: 'Batch not found.', changed: undefined };

  const [, { count }] = await prisma.$transaction([
    prisma.batch.update({ where: { id: batchId }, data: { meetLink } }),
    prisma.class.updateMany({ where: { batchId, meetLink: { not: null } }, data: { meetLink: null } }),
  ]);
  if (before.meetLink !== meetLink || count > 0) {
    await emailBatch(
      batchId,
      `New class link for ${before.name}`,
      `<p>The class link for <strong>${before.name}</strong> has changed. Use this link for every class from now on:</p>
       <p><a href="${meetLink}">${meetLink}</a></p>`,
    );
  }

  await classesChanged(batchId);
  revalidatePath(`/admin/batches/${batchId}`);
  revalidatePath(`/teacher/batches/${batchId}`);
  revalidatePath(`/student/batches/${batchId}`);
  return { error: undefined, changed: count };
}

const addClassSchema = z.object({
  batchId: z.string().min(1),
  // datetime-local gives "2026-09-24T17:30" with no zone; admins mean IST.
  scheduledAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Pick a date and time'),
  // Pre-filled with the batch's link; a different value replaces it for every class.
  meetLink: meetLinkSchema,
  topic: z.string().trim().max(200).optional(),
});

export async function addClass(_: unknown, formData: FormData) {
  await requireAdmin();

  const parsed = addClassSchema.safeParse({
    batchId: formData.get('batchId'),
    scheduledAt: formData.get('scheduledAt'),
    meetLink: formData.get('meetLink'),
    topic: formData.get('topic') || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }

  const { batchId, meetLink, topic } = parsed.data;
  const scheduledAt = new Date(`${parsed.data.scheduledAt}:00+05:30`);
  const batch = await prisma.batch.findUnique({ where: { id: batchId }, select: { meetLink: true, teacherId: true } });
  if (!batch) return { error: 'Batch not found.' };
  const clash = await clashProblem(batch.teacherId, null, scheduledAt);
  if (clash) return { error: clash };

  // The teacher and families get a calendar invite (below), then a reminder email 30 minutes before each class.
  const created = await prisma.class.create({ data: { batchId, scheduledAt, topic: topic || null } });
  await logActivity('class', `Added a class: ${(await prisma.batch.findUnique({ where: { id: batchId }, select: { name: true } }))?.name}, ${formatIst(scheduledAt)}`);
  if (meetLink !== batch.meetLink) await prisma.batch.update({ where: { id: batchId }, data: { meetLink } });

  await classesChanged(batchId);
  await sendClassInvite(created.id, 'new');
  revalidatePath(`/admin/batches/${batchId}`);
  return { error: undefined };
}

/**
 * Admin: edit one class (weekly, one-off or from the sheet): move it to another date and time,
 * and set or clear its topic and own Meet link. An empty link means the batch's Meet link.
 * A move emails the batch, as adding a class does.
 */
export async function updateClassTopic(formData: FormData) {
  await requireAdmin();
  const classId = String(formData.get('classId') ?? '');
  const topic = String(formData.get('topic') ?? '').trim().slice(0, 200);
  const link = String(formData.get('meetLink') ?? '').trim();
  if (link && !meetLinkSchema.safeParse(link).success) return; // https only, as everywhere
  // datetime-local gives "2026-09-24T17:30" with no zone; admins mean IST.
  const when = String(formData.get('scheduledAt') ?? '');
  const movedTo = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(when) ? new Date(`${when}:00+05:30`) : null;

  const cls = await prisma.class.findUnique({
    where: { id: classId },
    select: { batchId: true, scheduledAt: true, slotId: true, takenById: true, batch: { select: { meetLink: true, teacherId: true } } },
  });
  if (!cls) return;
  // The box shows the batch's link when the class has none of its own: saved unchanged, the class
  // keeps following the batch's link (so "Save for all classes" still reaches it).
  const data = { topic: topic || null, meetLink: link && link !== cls.batch.meetLink ? link : null };
  const moved = movedTo && movedTo.getTime() !== cls.scheduledAt.getTime() ? movedTo : null;

  const clash = moved && (await clashProblem(cls.takenById ?? cls.batch.teacherId, classId, moved));
  if (clash) redirect(`/admin/batches/${cls.batchId}?clash=${encodeURIComponent(`Class not moved: ${clash}`)}`);

  let movedId: string | null = null;
  if (!moved) await prisma.class.update({ where: { id: classId }, data });
  else {
    const was = await classLabel(classId);
    movedId = await moveClass({ id: classId, batchId: cls.batchId, slotId: cls.slotId }, moved, data);
    await logActivity('class', `Moved ${was} to ${formatIst(moved)}`);
  }

  // In person: the address replaces the Meet link on the site (blank = online). A moved weekly
  // class is a new class, so the address goes on whichever class is now at that time.
  const address = String(formData.get('address') ?? '').trim().slice(0, 200);
  const target = moved ? await prisma.class.findFirst({ where: { batchId: cls.batchId, scheduledAt: moved, status: 'SCHEDULED' }, select: { id: true } }) : { id: classId };
  if (target) {
    if (address) await prisma.classLocation.upsert({ where: { classId: target.id }, create: { classId: target.id, address }, update: { address } });
    else await prisma.classLocation.deleteMany({ where: { classId: target.id } });
  }

  // A move sends the teacher and families an updated invite; a topic or link change sends nothing.
  await classesChanged(cls.batchId);
  if (movedId) await sendClassInvite(movedId, 'moved', cls.scheduledAt);
  revalidatePath(`/admin/batches/${cls.batchId}`);
}

export type SheetSyncResult = {
  error?: string;
  added?: number;
  updated?: number; // classes whose topic or Meet link changed
  skippedPast?: number;
  removed?: number; // upcoming classes that were not in the sheet
  keptBecauseOfErrors?: boolean; // nothing removed: some rows could not be read
  rowErrors?: { row: number; message: string }[];
};

/**
 * Admin: read the batch's Google Sheet (Date, Time, Topic) and make its upcoming classes match.
 * A row at the same time as an existing class (weekly or not) sets that class's topic, and brings
 * it back if it was cancelled or removed; any
 * other future row becomes a class; an upcoming scheduled class the sheet no longer has is
 * removed. Past, cancelled and weekly-slot classes are never removed, and nothing is removed
 * when rows could not be read or the sheet has no classes, so a broken sheet can't wipe the
 * schedule. No per-class email goes out: a whole term at once would flood everyone's inbox.
 */
export async function syncScheduleSheet(_: unknown, formData: FormData): Promise<SheetSyncResult> {
  await requireAdmin();
  const batchId = String(formData.get('batchId') ?? '');
  const link = String(formData.get('sheetLink') ?? '').trim();
  const csvUrl = sheetCsvUrl(link);
  if (!csvUrl) return { error: 'Paste a Google Sheets link (https://docs.google.com/spreadsheets/d/…).' };

  const res = await fetch(csvUrl, { cache: 'no-store' });
  const type = res.headers.get('content-type') ?? '';
  if (!res.ok || !type.includes('text/csv')) {
    return { error: 'Could not read the sheet. In Google Sheets: Share → General access → "Anyone with the link" (Viewer).' };
  }
  const { classes, errors } = parseSchedule(await res.text());

  await prisma.batch.update({ where: { id: batchId }, data: { scheduleSheetLink: link } });
  const now = Date.now();
  let added = 0;
  let updated = 0;
  let skippedPast = 0;
  for (const row of classes) {
    if (row.scheduledAt.getTime() <= now) {
      skippedPast++;
      continue;
    }
    const existing = await prisma.class.findFirst({ where: { batchId, scheduledAt: row.scheduledAt } });
    const data = { topic: row.topic || null, meetLink: row.meetLink };
    if (existing && (existing.status === 'CANCELLED' || existing.status === 'REMOVED')) {
      // A row in the sheet means the class takes place: a cancelled or removed class at that
      // time (often a weekly one) comes back, rather than hiding the sheet's class.
      await prisma.class.update({
        where: { id: existing.id },
        data: { ...data, status: 'SCHEDULED', reminderSentAt: null, teacherWaRemindedAt: null, lastCallSentAt: null, lastCallWaAt: null },
      });
      added++;
    } else if (existing) {
      if ((existing.topic ?? null) !== data.topic || (existing.meetLink ?? null) !== data.meetLink) {
        await prisma.class.update({ where: { id: existing.id }, data });
        updated++;
      }
    } else {
      await prisma.class.create({ data: { batchId, scheduledAt: row.scheduledAt, ...data } });
      added++;
    }
  }

  let removed = 0;
  const keptBecauseOfErrors = errors.length > 0;
  if (!keptBecauseOfErrors && classes.length > 0) {
    ({ count: removed } = await prisma.class.deleteMany({
      where: {
        batchId,
        status: 'SCHEDULED',
        slotId: null,
        scheduledAt: { gt: new Date(now), notIn: classes.map((c) => c.scheduledAt) },
      },
    }));
  }

  await classesChanged(batchId);
  revalidatePath(`/admin/batches/${batchId}`);
  return { added, updated, skippedPast, removed, keptBecauseOfErrors, rowErrors: errors.slice(0, 10) };
}

const cancelClassSchema = z.object({
  classId: z.string().min(1),
  batchId: z.string().min(1),
});

export async function cancelClass(formData: FormData) {
  await requireAdmin();

  const parsed = cancelClassSchema.safeParse({
    classId: formData.get('classId'),
    batchId: formData.get('batchId'),
  });

  if (!parsed.success) return;

  const { classId, batchId } = parsed.data;
  // Only a still-scheduled class flips. No reminder goes; the teacher and families get a cancellation
  // that takes it off their calendars only within 30 minutes of the start (`quietCancel`).
  const { count } = await prisma.class.updateMany({
    where: { id: classId, batchId, status: 'SCHEDULED' },
    data: { status: 'CANCELLED' },
  });
  if (count) await logActivity('class', `Cancelled ${await classLabel(classId)}`);

  await classesChanged(batchId);
  if (count) await sendClassInvite(classId, 'cancelled');
  revalidatePath(`/admin/batches/${batchId}`);
}

/**
 * Admin: undo a cancel, for a class still ahead. Its reminders go out as usual. Within 30 minutes
 * of the start the teacher and families get its invite again (they may have had a cancellation);
 * earlier, nobody heard, so nothing is sent. Clash rules apply, as for adding a class.
 */
export async function restoreClass(formData: FormData) {
  await requireAdmin();
  const parsed = cancelClassSchema.safeParse({ classId: formData.get('classId'), batchId: formData.get('batchId') });
  if (!parsed.success) return;
  const { classId, batchId } = parsed.data;
  const cls = await prisma.class.findFirst({
    where: { id: classId, batchId, status: 'CANCELLED', scheduledAt: { gt: new Date() } },
    select: { scheduledAt: true, takenById: true, batch: { select: { teacherId: true } } },
  });
  if (!cls) return;
  const clash = await clashProblem(cls.takenById ?? cls.batch.teacherId, classId, cls.scheduledAt);
  if (clash) redirect(`/admin/batches/${batchId}?clash=${encodeURIComponent(`Class not restored: ${clash}`)}`);
  const { count } = await prisma.class.updateMany({
    where: { id: classId, status: 'CANCELLED' },
    data: { status: 'SCHEDULED', reminderSentAt: null, teacherWaRemindedAt: null, lastCallSentAt: null, lastCallWaAt: null },
  });
  if (!count) return;
  await logActivity('class', `Restored ${await classLabel(classId)}`);
  await classesChanged(batchId);
  if (!quietCancel(cls.scheduledAt)) await sendClassInvite(classId, 'new');
  revalidatePath(`/admin/batches/${batchId}`);
}

/** Admin: a class finished early. Lists and calendars show it as ended (they do anyway an hour in). */
export async function markClassEnded(formData: FormData) {
  await requireAdmin();
  const parsed = cancelClassSchema.safeParse({ classId: formData.get('classId'), batchId: formData.get('batchId') });
  if (!parsed.success) return;
  const { classId, batchId } = parsed.data;
  await prisma.class.updateMany({ where: { id: classId, batchId, status: 'SCHEDULED' }, data: { status: 'COMPLETED' } });
  await classesChanged(batchId);
  revalidatePath(`/admin/batches/${batchId}`);
}

/** Admin: marks who taught a class (the batch's teacher or a substitute); blank clears it. */
export async function setClassTaker(formData: FormData) {
  await requireAdmin();
  const parsed = cancelClassSchema.extend({ teacherId: z.string() }).safeParse({
    classId: formData.get('classId'),
    batchId: formData.get('batchId'),
    teacherId: formData.get('teacherId'),
  });
  if (!parsed.success) return;
  const { classId, batchId, teacherId } = parsed.data;
  if (teacherId && !(await prisma.user.findFirst({ where: { id: teacherId, role: 'TEACHER' }, select: { id: true } }))) return;
  const person = { id: true, email: true, altEmails: true, isActive: true } as const;
  const before = await prisma.class.findFirst({
    where: { id: classId, batchId },
    select: { status: true, scheduledAt: true, takenBy: { select: person }, batch: { select: { teacherId: true } } },
  });
  if (!before) return;
  await prisma.class.update({ where: { id: classId }, data: { takenById: teacherId || null } });
  const taker = teacherId ? (await prisma.user.findUnique({ where: { id: teacherId }, select: { name: true } }))?.name : null;
  await logActivity('class', taker ? `Marked ${taker} as taking ${await classLabel(classId)}` : `Cleared who took ${await classLabel(classId)}`);

  // An upcoming class (Admin → Calendar's Substitute box): the new substitute gets an invite (and,
  // from then on, its reminders); one taken off it gets a cancellation. Nobody else hears.
  if (before.status === 'SCHEDULED' && !classEnded(before)) {
    const old = substituteOf(before);
    const next = substituteOf({ ...before, takenBy: teacherId ? await prisma.user.findUnique({ where: { id: teacherId }, select: person }) : null });
    if (old && old.id !== next?.id) await sendClassInvite(classId, 'cancelled', undefined, ownEmails(old));
    if (next && next.id !== old?.id) await sendClassInvite(classId, 'new', undefined, ownEmails(next));
  }
  revalidatePath(`/admin/batches/${batchId}`);
  revalidatePath('/admin/calendar');
}

/**
 * Admin: takes a cancelled class off the admin, teacher and student lists; the next calendar sync
 * deletes its events. Kept as REMOVED rather than deleted, or the weekly top-up would bring it back.
 */
export async function removeClass(formData: FormData) {
  await requireAdmin();
  const parsed = cancelClassSchema.safeParse({ classId: formData.get('classId'), batchId: formData.get('batchId') });
  if (!parsed.success) return;
  const { classId, batchId } = parsed.data;
  await prisma.class.updateMany({ where: { id: classId, batchId, status: 'CANCELLED' }, data: { status: 'REMOVED' } });
  await classesChanged(batchId);
  revalidatePath(`/admin/batches/${batchId}`);
}

/** Admin: turns the batch's class reminders (email, WhatsApp and app push, 30 minutes before each class) on or off. */
export async function setWaReminders(formData: FormData) {
  await requireAdmin();
  const batchId = String(formData.get('batchId') ?? '');
  await prisma.batch.update({ where: { id: batchId }, data: { waReminders: formData.get('on') === '1' } });
  revalidatePath(`/admin/batches/${batchId}`);
}

export type InvitesResult = { error?: string; added?: number; updated?: number; removed?: number; pending?: number };

const pausedMessage = (until: string) =>
  `Google is still refusing new calendar events for this account (its limit for new accounts), so it will try again automatically after about ${new Date(until).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })} IST. You can also press the button again later. Classes already added are fine, and reminder emails are not affected.`;

/**
 * Admin batch page: put this batch's next 30 days into its people's Google Calendars now (as
 * invitations, no email), instead of waiting for the cron. The reminder 30 minutes before each class is the only email.
 */
export async function sendBatchInvites(_: unknown, formData: FormData): Promise<InvitesResult> {
  await requireAdmin();
  const batchId = String(formData.get('batchId') ?? '');
  if (!(await connectedEmail())) {
    return { error: 'Connect Google Calendar first (Admin overview → Connect Google Calendar).' };
  }
  try {
    const result = await syncCalendar({ batchId, budget: 12, ignorePause: true });
    if ('skipped' in result) return { error: `Not sent: ${result.skipped}.` };
    if ('paused' in result) return { error: pausedMessage(result.paused!) };
    return result;
  } catch (err) {
    if (err instanceof CalendarLimitError) return { error: pausedMessage(err.message) };
    if (err instanceof CalendarReconnectError) {
      return { error: 'One more Google permission is needed: press Reconnect on the Admin overview, allow access, then try again.' };
    }
    console.error('[google-calendar] batch invites failed:', err);
    return { error: 'Google did not accept the invites. Try Reconnect on the Admin overview.' };
  }
}

/**
 * Admin batch page: the emails this batch's calendar is shared with and its reminders go to.
 * A blank list means the accounts' own emails. The next calendar update shares with new
 * addresses (Google emails each one once) and unshares removed ones.
 */
export async function saveBatchEmails(_: unknown, formData: FormData) {
  await requireAdmin();
  const batchId = String(formData.get('batchId') ?? '');
  const teacher = parseEmails(String(formData.get('teacherEmails') ?? ''));
  const family = parseEmails(String(formData.get('familyEmails') ?? ''));
  for (const list of [teacher, family]) {
    if ('bad' in list) return { error: `"${list.bad}" is not an email address.`, saved: false };
  }
  await prisma.batch.update({
    where: { id: batchId },
    data: { teacherEmails: (teacher as { emails: string[] }).emails, familyEmails: (family as { emails: string[] }).emails },
  });
  revalidatePath(`/admin/batches/${batchId}`);
  return { error: undefined, saved: true };
}

/**
 * Admin: turns automatic recording of this batch's classes on (admin confirms the families were
 * told classes are recorded) or off. The AlmaEd recorder then joins and streams every class.
 */
export async function setAutoRecord(formData: FormData) {
  await requireAdmin();
  const batchId = String(formData.get('batchId') ?? '');
  const on = formData.get('on') === '1';
  if (on && formData.get('told') !== 'yes') return;
  await prisma.batch.update({ where: { id: batchId }, data: { autoRecordAt: on ? new Date() : null } });
  revalidatePath(`/admin/batches/${batchId}`);
}

/** Admin: add a co-teacher to a batch (lib/co-teacher.ts). */
export async function addCoTeacher(formData: FormData) {
  await requireAdmin();
  const batchId = String(formData.get('batchId') ?? '');
  const teacherId = String(formData.get('teacherId') ?? '');
  const [batch, teacher] = await Promise.all([
    prisma.batch.findUnique({ where: { id: batchId }, select: { name: true, teacherId: true } }),
    prisma.user.findFirst({ where: { id: teacherId, role: 'TEACHER' }, select: { name: true } }),
  ]);
  if (!batch || !teacher || batch.teacherId === teacherId) return;
  await prisma.batchCoTeacher.upsert({ where: { batchId_teacherId: { batchId, teacherId } }, create: { batchId, teacherId }, update: {} });
  await logActivity('class', `Added ${teacher.name} as co-teacher of ${batch.name}`);
  revalidatePath(`/admin/batches/${batchId}`);
}

/** Admin: remove a co-teacher from a batch. */
export async function removeCoTeacher(formData: FormData) {
  await requireAdmin();
  const batchId = String(formData.get('batchId') ?? '');
  const teacherId = String(formData.get('teacherId') ?? '');
  const { count } = await prisma.batchCoTeacher.deleteMany({ where: { batchId, teacherId } });
  if (count) await logActivity('class', `Removed a co-teacher from ${(await prisma.batch.findUnique({ where: { id: batchId }, select: { name: true } }))?.name}`);
  revalidatePath(`/admin/batches/${batchId}`);
}

/**
 * Admin: every upcoming class of one of a batch's repeating Google Calendar events to a new time of
 * day (IST), each on its own date. AlmaEd moves the classes; the sync writes each date's new time into
 * Google (every date already carries AlmaEd's marks, so changing the series itself in Google could
 * leave them behind), and its later dates come in at this time (rollForward). Same checks as moving
 * one class, all before anything moves: nothing else of the batch then, the teacher free. Quiet: no
 * email per class; the reminders go at the new time.
 */
export async function changeSeriesTime(formData: FormData) {
  await requireAdmin();
  const batchId = String(formData.get('batchId') ?? '');
  const seriesId = String(formData.get('seriesId') ?? '');
  const time = String(formData.get('time') ?? '');
  const back = (note: string): never => redirect(`/admin/batches/${batchId}?tab=settings&note=${encodeURIComponent(note)}`);
  if (!seriesId || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) back('Pick the new time.');
  const rows = await prisma.calendarEvent.findMany({ where: { calendarId: MAIN, eventId: { startsWith: `${seriesId}_` } }, select: { classId: true } });
  const now = new Date();
  const classes = await prisma.class.findMany({
    where: { id: { in: rows.map((r) => r.classId) }, batchId, status: 'SCHEDULED', scheduledAt: { gt: now } },
    select: { id: true, batchId: true, slotId: true, scheduledAt: true, takenById: true, batch: { select: { name: true, teacherId: true } } },
    orderBy: { scheduledAt: 'asc' },
  });
  const moves = classes.map((c) => ({ c, to: atIstTime(c.scheduledAt, time) })).filter(({ c, to }) => to.getTime() !== c.scheduledAt.getTime() && to > now);
  if (!moves.length) back('Nothing to move: the upcoming classes are already at that time.');
  const moving = new Set(moves.map(({ c }) => c.id));
  for (const { c, to } of moves) {
    const there = await prisma.class.findFirst({ where: { batchId, scheduledAt: to, status: 'SCHEDULED', id: { notIn: [...moving] } }, select: { id: true } });
    if (there) back(`Nothing moved: the batch already has a class on ${formatIst(to)}.`);
    const clash = await clashProblem(c.takenById ?? c.batch.teacherId, c.id, to);
    if (clash) back(`Nothing moved: ${formatIst(to)}: ${clash}`);
  }
  for (const { c, to } of moves) await moveClass(c, to);
  const name = moves[0]!.c.batch.name;
  await logActivity('class', `Moved ${moves.length} upcoming classes of ${name} to ${time} IST (every date of its repeating Google Calendar event)`);
  await classesChanged(batchId);
  revalidatePath(`/admin/batches/${batchId}`);
  revalidatePath('/admin/calendar');
  back(`Moved ${moves.length} upcoming classes to ${time} IST. Google Calendar shows the new times within a few minutes, and the reminders go at the new time.`);
}
