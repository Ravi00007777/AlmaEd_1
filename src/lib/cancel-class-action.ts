'use server';

import { revalidatePath } from 'next/cache';
import { classesChanged } from '@/lib/classes-changed';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { scheduleRules } from '@/lib/reschedule-rules';
import { formatIst } from '@/lib/ist';
import { classCancelledByStudent } from '@/lib/email-templates';
import { logActivity, classLabel } from '@/lib/activity';

const back = (msg: string) => redirect(`/student/reschedule?reschedule=${encodeURIComponent(msg)}`);

/**
 * A student cancels an upcoming class of their own 1:1 batch, with admin's notice (Admin →
 * Reschedules → Rules). Inside the notice only when admin allows late cancellation, and then it
 * uses one class credit (a −1 adjustment, if the student has prepaid credits).
 */
export async function cancelOwnClass(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') return;
  const studentId = session.user.id;
  const reason = String(formData.get('reason') ?? '').trim().slice(0, 300) || null;
  const cls = await prisma.class.findUnique({
    where: { id: String(formData.get('classId') ?? '') },
    select: {
      id: true,
      batchId: true,
      status: true,
      scheduledAt: true,
      batch: { select: { name: true, archivedAt: true, teacher: { select: { email: true, altEmails: true } }, students: { select: { studentId: true } } } },
    },
  });
  // A group batch's class is everyone's, so only a 1:1 batch's student may cancel it.
  const own = cls && !cls.batch.archivedAt && cls.batch.students.length === 1 && cls.batch.students[0].studentId === studentId;
  if (!cls || !own || cls.status !== 'SCHEDULED') return back('That class can’t be cancelled here.');
  const rules = await scheduleRules();
  if (!rules.studentCancel) return back('Classes are cancelled by the AlmaEd team. Please ask them.');
  const late = cls.scheduledAt.getTime() < Date.now() + rules.noticeHours * 3600e3;
  if (late && (!rules.lateCancelCharge || cls.scheduledAt.getTime() <= Date.now())) return back(`Too late to cancel: cancel at least ${rules.noticeHours} hours before the class.`);

  const { count } = await prisma.class.updateMany({ where: { id: cls.id, status: 'SCHEDULED' }, data: { status: 'CANCELLED' } });
  if (!count) return back('That class was already changed.');
  await classesChanged(cls.batchId);
  // A late cancellation uses a credit, for students on prepaid packs.
  const charged = late && (await prisma.creditPack.count({ where: { studentId } })) > 0;
  if (charged) {
    await prisma.creditPack.create({ data: { studentId, classes: -1, note: `Late cancellation: ${formatIst(cls.scheduledAt)}` } });
  }
  const why = late ? [reason, 'late cancellation'].filter(Boolean).join(' · ') : reason;
  await logActivity('class', `${session.user.name ?? 'A student'} cancelled ${await classLabel(cls.id)}${why ? ` (${why})` : ''}`);

  const admins = await prisma.user.findMany({ where: { role: 'ADMIN', isActive: true }, select: { email: true, altEmails: true } });
  const m = classCancelledByStudent(session.user.name ?? 'A student', cls.batch.name, cls.scheduledAt, why);
  await sendEmails([cls.batch.teacher, ...admins], m.subject, m.html);

  revalidatePath('/student');
  back(`Class cancelled${charged ? ' (late: one class credit used)' : ''}. Your teacher and the AlmaEd team have been told.`);
}
