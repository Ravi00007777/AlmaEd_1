'use server';

import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import { sendEmails } from '@/lib/notify';
import { demoConfirmationStudent, demoConfirmationTeacher } from '@/lib/email-templates';
import { DEMO_INCLUDE, demoPeople } from '@/lib/demo';

async function requireAdmin() {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') throw new Error('Not authorized.');
}

export type FormResult = { error?: string; ok?: string } | undefined;

const optional = (v: FormDataEntryValue | null) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
const phone = z.string().regex(/^\+?[\d\s-]{10,16}$/, 'Enter a WhatsApp number with at least 10 digits').optional();
const email = z.string().email('Enter a valid email').optional();

const teacherSchema = z.object({ name: z.string().trim().min(2, 'Enter the teacher’s name').max(80), email, phone });

/** Demo tab: a teacher for demo classes only (no login, not a real teacher). */
export async function addDemoTeacher(_: FormResult, formData: FormData): Promise<FormResult> {
  await requireAdmin();
  const parsed = teacherSchema.safeParse({ name: formData.get('name') ?? '', email: optional(formData.get('email')), phone: optional(formData.get('phone')) });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the details' };
  if (!parsed.data.email && !parsed.data.phone) return { error: 'Add an email or a WhatsApp number, so the teacher gets the reminders.' };
  await prisma.demoTeacher.create({ data: parsed.data });
  revalidatePath('/admin/demos');
  return { ok: `${parsed.data.name} added.` };
}

const demoSchema = z.object({
  // datetime-local gives "2026-10-12T17:30" with no zone; admins mean IST.
  when: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Pick a date and time'),
  meetLink: z.string().url('Enter a valid Meet link').startsWith('https://', 'Enter a valid Meet link'),
  topic: z.string().trim().max(120).optional(),
  teacherId: z.string().min(1, 'Pick a demo teacher'),
  studentMode: z.enum(['existing', 'new']),
  studentId: z.string().optional(),
  studentName: z.string().trim().max(80).optional(),
  studentEmail: email,
  studentPhone: phone,
  parentPhone: phone,
});

/** Demo tab: books a demo class and sends the confirmation emails (WhatsApp follows from the relay). */
export async function scheduleDemo(_: FormResult, formData: FormData): Promise<FormResult> {
  await requireAdmin();
  const parsed = demoSchema.safeParse({
    when: formData.get('when') ?? '',
    meetLink: String(formData.get('meetLink') ?? '').trim(),
    topic: optional(formData.get('topic')),
    teacherId: formData.get('teacherId') ?? '',
    studentMode: formData.get('studentMode') ?? 'new',
    studentId: optional(formData.get('studentId')),
    studentName: optional(formData.get('studentName')),
    studentEmail: optional(formData.get('studentEmail')),
    studentPhone: optional(formData.get('studentPhone')),
    parentPhone: optional(formData.get('parentPhone')),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the details' };
  const d = parsed.data;
  const scheduledAt = new Date(`${d.when}:00+05:30`);
  if (scheduledAt.getTime() < Date.now()) return { error: 'Pick a time in the future.' };

  if (d.studentMode === 'existing') {
    if (!d.studentId) return { error: 'Pick a student' };
  } else {
    if (!d.studentName || d.studentName.length < 2) return { error: 'Enter the student’s name' };
    if (!d.studentEmail && !d.studentPhone && !d.parentPhone) return { error: 'Add an email or a WhatsApp number for the student, so they get the reminders.' };
  }

  const demo = await prisma.demoClass.create({
    data: {
      scheduledAt,
      meetLink: d.meetLink,
      topic: d.topic || null,
      teacherId: d.teacherId,
      ...(d.studentMode === 'existing'
        ? { studentId: d.studentId }
        : { studentName: d.studentName, studentEmail: d.studentEmail ?? null, studentPhone: d.studentPhone ?? null, parentPhone: d.parentPhone ?? null }),
    },
    include: DEMO_INCLUDE,
  });

  // The confirmation by email now; the relay sends the WhatsApp one within a minute.
  const people = demoPeople(demo);
  const info = { at: demo.scheduledAt, topic: demo.topic, link: demo.meetLink };
  const s = demoConfirmationStudent(people.student.name, info);
  const t = demoConfirmationTeacher(people.teacher.name, people.student.name, info);
  await Promise.all([
    sendEmails(people.student.emails.map((e) => ({ email: e })), s.subject, s.html),
    sendEmails(people.teacher.emails.map((e) => ({ email: e })), t.subject, t.html),
  ]);

  revalidatePath('/admin/demos');
  return { ok: `Demo booked with ${people.student.name}. Confirmation sent.` };
}

/** Demo tab: cancels a demo; no reminders go out for it. */
export async function cancelDemo(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get('demoId') ?? '');
  await prisma.demoClass.updateMany({ where: { id, status: 'SCHEDULED' }, data: { status: 'CANCELLED' } });
  revalidatePath('/admin/demos');
}
