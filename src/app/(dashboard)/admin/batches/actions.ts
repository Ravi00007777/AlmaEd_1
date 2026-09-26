'use server';

import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { sendEmails } from '@/lib/notify';
import { whatsappInstructions } from '@/lib/wa-relay';
import { isGroupInviteLink, linkExistingGroup, requestNewGroup } from '@/lib/wa-group-link';
import { isDriveLink } from '@/lib/drive-link';
import { topUpWeeklyClasses } from '@/lib/weekly-classes';
import { WEEKDAYS } from '@/lib/weekly-occurrences';

async function requireAdmin() {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') throw new Error('Not authorized.');
  return session;
}

const ist = (d: Date) => d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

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
const meetLinkSchema = z.string().url('Enter a valid Meet link').startsWith('https://', 'Enter a valid Meet link');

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
      students: { create: studentIds.map((studentId) => ({ studentId })) },
    },
  });

  const recipients = await prisma.user.findMany({
    where: { id: { in: [teacherId, ...studentIds] } },
    select: { email: true, altEmails: true, role: true },
  });

  const body = `<p>You've been added to the batch <strong>${name}</strong>${scheduleNote ? ` (${scheduleNote})` : ''}.</p>
     <p>Join every class for this batch using the same link:</p>
     <p><a href="${meetLink}">${meetLink}</a></p>`;

  // Teachers and students are told different numbers: each side only ever sees its own.
  for (const role of ['TEACHER', 'STUDENT'] as const) {
    await sendEmails(
      recipients.filter((r) => r.role === role),
      `You've been added to ${name}`,
      body + whatsappInstructions(role),
    );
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

/** Admin batch page: the Google Drive folder for this batch's assignments (empty clears it). */
export async function updateDriveLink(_: unknown, formData: FormData) {
  await requireAdmin();
  const batchId = String(formData.get('batchId') ?? '');
  const link = String(formData.get('driveLink') ?? '').trim();
  if (link && !isDriveLink(link)) return { error: 'Paste a Google Drive link (https://drive.google.com/…).' };
  await prisma.batch.update({ where: { id: batchId }, data: { driveLink: link || null } });
  revalidatePath(`/admin/batches/${batchId}`);
  revalidatePath(`/teacher/batches/${batchId}`);
  revalidatePath(`/student/batches/${batchId}`);
  return { error: undefined };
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

const updateMeetLinkSchema = z.object({
  batchId: z.string().min(1),
  meetLink: meetLinkSchema,
});

export async function updateMeetLink(_: unknown, formData: FormData) {
  await requireAdmin();

  const parsed = updateMeetLinkSchema.safeParse({
    batchId: formData.get('batchId'),
    meetLink: formData.get('meetLink'),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }

  const { batchId, meetLink } = parsed.data;
  const before = await prisma.batch.findUnique({ where: { id: batchId }, select: { meetLink: true, name: true } });
  if (!before) return { error: 'Batch not found.' };
  if (before.meetLink === meetLink) return { error: undefined };

  await prisma.batch.update({ where: { id: batchId }, data: { meetLink } });

  // Everyone joins by this link, so an unannounced change means missed classes.
  await emailBatch(
    batchId,
    `New class link for ${before.name}`,
    `<p>The Google Meet link for <strong>${before.name}</strong> has changed. Use this link from now on:</p>
     <p><a href="${meetLink}">${meetLink}</a></p>`,
  );

  revalidatePath(`/admin/batches/${batchId}`);
  return { error: undefined };
}

const addClassSchema = z.object({
  batchId: z.string().min(1),
  // datetime-local gives "2026-09-24T17:30" with no zone; admins mean IST.
  scheduledAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Pick a date and time'),
  // Pre-filled with the batch's link; a different value replaces it for every class.
  meetLink: meetLinkSchema,
});

export async function addClass(_: unknown, formData: FormData) {
  await requireAdmin();

  const parsed = addClassSchema.safeParse({
    batchId: formData.get('batchId'),
    scheduledAt: formData.get('scheduledAt'),
    meetLink: formData.get('meetLink'),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }

  const { batchId, meetLink } = parsed.data;
  const scheduledAt = new Date(`${parsed.data.scheduledAt}:00+05:30`);
  const batch = await prisma.batch.findUnique({ where: { id: batchId }, select: { name: true, meetLink: true } });
  if (!batch) return { error: 'Batch not found.' };

  const linkChanged = meetLink !== batch.meetLink;
  await prisma.class.create({ data: { batchId, scheduledAt } });
  if (linkChanged) await prisma.batch.update({ where: { id: batchId }, data: { meetLink } });

  const when = ist(scheduledAt);
  await emailBatch(
    batchId,
    `Class scheduled: ${batch.name}, ${when} IST`,
    `<p>A class for <strong>${batch.name}</strong> is scheduled for ${when} IST.</p>
     ${linkChanged ? '<p>The Google Meet link has changed. Use this link from now on:</p>' : ''}
     <p><a href="${meetLink}">${linkChanged ? meetLink : 'Join on Google Meet'}</a></p>`,
  );

  revalidatePath(`/admin/batches/${batchId}`);
  return { error: undefined };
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
  // Only a still-scheduled class flips, so a double click can't notify twice.
  const { count } = await prisma.class.updateMany({
    where: { id: classId, batchId, status: 'SCHEDULED' },
    data: { status: 'CANCELLED' },
  });

  if (count > 0) {
    const cls = await prisma.class.findUnique({ where: { id: classId }, select: { scheduledAt: true, batch: { select: { name: true } } } });
    if (cls) {
      const when = ist(cls.scheduledAt);
      await emailBatch(
        batchId,
        `Class cancelled: ${cls.batch.name}, ${when} IST`,
        `<p>The <strong>${cls.batch.name}</strong> class on ${when} IST is cancelled.</p>`,
      );
    }
  }

  revalidatePath(`/admin/batches/${batchId}`);
}
