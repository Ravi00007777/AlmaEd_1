'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { MIN_NOTICE_HOURS } from '@/lib/reschedule';
import { classCancelledByStudent } from '@/lib/email-templates';
import { logActivity, classLabel } from '@/lib/activity';

const back = (msg: string) => redirect(`/student?reschedule=${encodeURIComponent(msg)}`);

/** A student cancels an upcoming class of their own 1:1 batch, at least 12 hours ahead. */
export async function cancelOwnClass(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') return;
  const studentId = session.user.id;
  const reason = String(formData.get('reason') ?? '').trim().slice(0, 300) || null;
  const cls = await prisma.class.findUnique({
    where: { id: String(formData.get('classId') ?? '') },
    select: {
      id: true,
      status: true,
      scheduledAt: true,
      batch: { select: { name: true, archivedAt: true, teacher: { select: { email: true, altEmails: true } }, students: { select: { studentId: true } } } },
    },
  });
  // A group batch's class is everyone's, so only a 1:1 batch's student may cancel it.
  const own = cls && !cls.batch.archivedAt && cls.batch.students.length === 1 && cls.batch.students[0].studentId === studentId;
  if (!cls || !own || cls.status !== 'SCHEDULED') return back('That class can’t be cancelled here.');
  if (cls.scheduledAt.getTime() < Date.now() + MIN_NOTICE_HOURS * 3600e3) return back(`Too late to cancel: cancel at least ${MIN_NOTICE_HOURS} hours before the class.`);

  const { count } = await prisma.class.updateMany({ where: { id: cls.id, status: 'SCHEDULED' }, data: { status: 'CANCELLED' } });
  if (!count) return back('That class was already changed.');
  await logActivity('class', `${session.user.name ?? 'A student'} cancelled ${await classLabel(cls.id)}${reason ? ` (${reason})` : ''}`);

  const admins = await prisma.user.findMany({ where: { role: 'ADMIN', isActive: true }, select: { email: true, altEmails: true } });
  const m = classCancelledByStudent(session.user.name ?? 'A student', cls.batch.name, cls.scheduledAt, reason);
  await sendEmails([cls.batch.teacher, ...admins], m.subject, m.html);

  revalidatePath('/student');
  back('Class cancelled. Your teacher and the AlmaEd team have been told.');
}
