'use server';

import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import { sendEmails } from '@/lib/notify';
import { progressReport } from '@/lib/email-templates';
import { monthLabel } from '@/lib/monthly-report';
import { reportFacts } from '@/lib/monthly-report-data';

/** Emails a student's family (their email and extra emails) the month's report with admin's text, and keeps it. */
export async function sendReport(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') throw new Error('Not authorized.');
  const studentId = String(formData.get('studentId') ?? '');
  const month = String(formData.get('month') ?? '');
  const body = String(formData.get('body') ?? '').trim().slice(0, 5000);
  if (!/^\d{4}-\d{2}$/.test(month) || !body) return;
  const student = await prisma.user.findFirst({ where: { id: studentId, role: 'STUDENT' }, select: { name: true, email: true, altEmails: true } });
  if (!student) return;

  const facts = (await reportFacts([studentId], month)).get(studentId)!;
  const mail = progressReport(student.name, monthLabel(month), body, facts, `${(process.env.NEXTAUTH_URL || '').replace(/\/$/, '')}/report/${studentId}/${month}`);
  const failed = await sendEmails([student], mail.subject, mail.html);
  if (failed.length === 1 + student.altEmails.length) return; // nobody got it: leave it unsent
  await prisma.progressReport.upsert({
    where: { studentId_month: { studentId, month } },
    create: { studentId, month, body },
    update: { body, sentAt: new Date() },
  });
  revalidatePath('/admin/reports');
}
