'use server';

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { announcement } from '@/lib/email-templates';
import { liveBatch } from '@/lib/workspace';

export type EmailResult = { error?: string; ok?: string } | undefined;

/** Admin → Email: sends one message to a batch's families, every family (not free trials), or every teacher. */
export async function sendAnnouncement(_: EmailResult, formData: FormData): Promise<EmailResult> {
  if ((await auth())?.user.role !== 'ADMIN') return { error: 'Not authorized.' };
  const to = String(formData.get('to') ?? '');
  const subject = String(formData.get('subject') ?? '').trim().slice(0, 150);
  const message = String(formData.get('message') ?? '').trim().slice(0, 5000);
  if (!subject || !message) return { error: 'Write a subject and a message.' };

  const select = { email: true, altEmails: true } as const;
  const people =
    to === 'students'
      ? await prisma.user.findMany({ where: { role: 'STUDENT', isActive: true, trialEndsAt: null }, select })
      : to === 'teachers'
        ? await prisma.user.findMany({ where: { role: 'TEACHER', isActive: true }, select })
        : to.startsWith('batch:')
          ? (await prisma.batchStudent.findMany({ where: { batchId: to.slice(6), batch: liveBatch(), student: { isActive: true } }, select: { student: { select } } })).map((m) => m.student)
          : [];
  if (!people.length) return { error: 'Nobody to send to.' };

  const m = announcement(subject, message);
  const failed = await sendEmails(people, m.subject, m.html);
  return failed.length ? { error: `Not sent to: ${failed.join(', ')}. The rest were sent.` } : { ok: `Sent to ${people.length} ${people.length === 1 ? 'person' : 'people'}.` };
}
