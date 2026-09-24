'use server';

import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { sendEmails } from '@/lib/notify';
import { assignTag, notifyBatch } from '@/lib/whatsapp/notify';
import { normalizeTag } from '@/lib/whatsapp/routing';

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
    select: { teacher: { select: { email: true } }, students: { select: { student: { select: { email: true } } } } },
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
    include: { students: { select: { id: true } } },
  });

  // WhatsApp tags: #batchtag addresses everyone, #studenttag one student.
  // A clash only stops tagging, never batch creation — admin can edit them.
  const base = normalizeTag('', name) ?? 'batch';
  for (let n = 1; n < 20; n += 1) {
    const tag = n === 1 ? base : `${base}-${n}`;
    try {
      await prisma.batch.update({ where: { id: batch.id }, data: { tag } });
      break;
    } catch {
      // taken by another batch of this teacher; try the next suffix
    }
  }
  for (const member of batch.students) await assignTag(member.id);

  const recipients = await prisma.user.findMany({
    where: { id: { in: [teacherId, ...studentIds] } },
    select: { email: true },
  });

  await sendEmails(
    recipients,
    `You've been added to ${name}`,
    `<p>You've been added to the batch <strong>${name}</strong>${scheduleNote ? ` (${scheduleNote})` : ''}.</p>
     <p>Join every class for this batch using the same link:</p>
     <p><a href="${meetLink}">${meetLink}</a></p>`,
  );
  await notifyBatch(
    batch.id,
    'batch welcome',
    (student) => `${student} has been added to ${name}${scheduleNote ? ` (${scheduleNote})` : ''}.\nJoin every class here:\n${meetLink}`,
    () => `You have been added as teacher of ${name}${scheduleNote ? ` (${scheduleNote})` : ''}.\nClass link:\n${meetLink}`,
  );

  redirect(`/admin/batches/${batch.id}`);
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
  const before = await prisma.batch.findUnique({ where: { id: batchId }, select: { meetLink: true } });
  if (!before) return { error: 'Batch not found.' };
  if (before.meetLink === meetLink) return { error: undefined };

  const batch = await prisma.batch.update({
    where: { id: batchId },
    data: { meetLink },
    select: { name: true, teacher: { select: { email: true } }, students: { select: { student: { select: { email: true } } } } },
  });

  // Everyone joins by this link, so an unannounced change means missed classes.
  await sendEmails(
    [batch.teacher, ...batch.students.map((s) => s.student)],
    `New class link for ${batch.name}`,
    `<p>The Google Meet link for <strong>${batch.name}</strong> has changed. Use this link from now on:</p>
     <p><a href="${meetLink}">${meetLink}</a></p>`,
  );
  await notifyBatch(
    batchId,
    'meet link change',
    (student, name) => `New class link for ${name} (${student}). Use this from now on:\n${meetLink}`,
    (name) => `New class link for ${name}. Use this from now on:\n${meetLink}`,
  );

  revalidatePath(`/admin/batches/${batchId}`);
  return { error: undefined };
}

const addClassSchema = z.object({
  batchId: z.string().min(1),
  // datetime-local gives "2026-09-24T17:30" with no zone; admins mean IST.
  scheduledAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Pick a date and time'),
});

export async function addClass(_: unknown, formData: FormData) {
  await requireAdmin();

  const parsed = addClassSchema.safeParse({
    batchId: formData.get('batchId'),
    scheduledAt: formData.get('scheduledAt'),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }

  const { batchId } = parsed.data;
  const scheduledAt = new Date(`${parsed.data.scheduledAt}:00+05:30`);
  const batch = await prisma.batch.findUnique({ where: { id: batchId }, select: { name: true, meetLink: true } });
  if (!batch) return { error: 'Batch not found.' };

  await prisma.class.create({ data: { batchId, scheduledAt } });

  const when = ist(scheduledAt);
  await emailBatch(
    batchId,
    `Class scheduled: ${batch.name}, ${when} IST`,
    `<p>A class for <strong>${batch.name}</strong> is scheduled for ${when} IST.</p>
     <p><a href="${batch.meetLink}">Join on Google Meet</a></p>`,
  );
  await notifyBatch(
    batchId,
    'class scheduled',
    (student, name) => `Class scheduled: ${name} for ${student}, ${when} IST.\n${batch.meetLink}`,
    (name) => `Class scheduled: ${name}, ${when} IST.\n${batch.meetLink}`,
  );

  revalidatePath(`/admin/batches/${parsed.data.batchId}`);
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
      await notifyBatch(
        batchId,
        'class cancelled',
        (student, name) => `Cancelled: ${name} class for ${student} on ${when} IST.`,
        (name) => `Cancelled: ${name} class on ${when} IST.`,
      );
    }
  }

  revalidatePath(`/admin/batches/${parsed.data.batchId}`);
}
