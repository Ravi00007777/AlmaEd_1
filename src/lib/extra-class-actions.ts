'use server';

import { revalidatePath } from 'next/cache';
import { classesChanged } from '@/lib/classes-changed';
import { sendClassInvite } from '@/lib/class-invite';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { clashProblem } from '@/lib/class-clash';
import { teacherSlots } from '@/lib/teacher-slots';
import { logActivity } from '@/lib/activity';
import { extraClassDecided, extraClassRequested } from '@/lib/email-templates';
import { teacherRestrictions } from '@/lib/teacher-restrictions';

const base = () => (process.env.NEXTAUTH_URL || '').replace(/\/$/, '');
const back = (path: string, msg: string) => redirect(`${path}?reschedule=${encodeURIComponent(msg)}`);

/** Student of a 1:1 batch: ask for an extra class at one of the teacher's free times. */
export async function requestExtraClass(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') return;
  const studentId = session.user.id;
  const batch = await prisma.batch.findFirst({
    where: { id: String(formData.get('batchId') ?? ''), archivedAt: null, students: { some: { studentId }, every: { studentId } } },
    select: { id: true, name: true, teacherId: true, teacher: { select: { email: true, altEmails: true } } },
  });
  if (!batch) return back('/student/reschedule', 'That batch can’t take extra classes here.');
  const at = new Date(String(formData.get('at') ?? ''));
  if (!(await teacherSlots(batch.teacherId)).some((s) => s.getTime() === at.getTime())) return back('/student/reschedule', 'That time is no longer free. Pick another.');
  const problem = await clashProblem(batch.teacherId, null, at);
  if (problem) return back('/student/reschedule', problem);
  if (await prisma.classBooking.count({ where: { studentId, status: 'PENDING' } }) >= 3) return back('/student/reschedule', 'You already have 3 requests waiting.');

  const note = String(formData.get('note') ?? '').trim().slice(0, 300) || null;
  await prisma.classBooking.create({ data: { batchId: batch.id, studentId, at, note } });
  await logActivity('class', `${session.user.name ?? 'A student'} asked for an extra class in ${batch.name}`);
  const admins = await prisma.user.findMany({ where: { role: 'ADMIN', isActive: true }, select: { email: true, altEmails: true } });
  const t = extraClassRequested(session.user.name ?? 'A student', batch.name, at, note, `${base()}/teacher/classes`);
  const a = extraClassRequested(session.user.name ?? 'A student', batch.name, at, note, `${base()}/admin/reschedules`);
  await Promise.all([sendEmails([batch.teacher], t.subject, t.html), sendEmails(admins, a.subject, a.html)]);
  revalidatePath('/student');
  back('/student/reschedule', 'Request sent. You’ll get an email once your teacher confirms.');
}

/** The batch's teacher or admin: approve (adds a one-off class) or decline. */
export async function decideExtraClass(formData: FormData) {
  const session = await auth();
  const role = session?.user.role;
  if (role !== 'ADMIN' && role !== 'TEACHER') return;
  const path = role === 'ADMIN' ? '/admin/reschedules' : '/teacher/classes';
  if (role === 'TEACHER' && (await teacherRestrictions()).scheduling) return back(path, 'Class times are changed by admin. Please ask them.');
  const b = await prisma.classBooking.findUnique({
    where: { id: String(formData.get('id') ?? '') },
    select: { id: true, at: true, status: true, batchId: true, batch: { select: { name: true, teacherId: true } }, student: { select: { name: true, email: true, altEmails: true } } },
  });
  if (!b || b.status !== 'PENDING') return back(path, 'That request was already handled.');
  if (role === 'TEACHER' && b.batch.teacherId !== session!.user.id) return;
  const approve = formData.get('decision') === 'approve';
  if (approve) {
    const problem = b.at <= new Date() ? 'the time has already passed.' : await clashProblem(b.batch.teacherId, null, b.at);
    if (problem) return back(path, `Can’t approve: ${problem}`);
  }
  // Only a still-pending request flips, so two people deciding at once can't both act.
  const { count } = await prisma.classBooking.updateMany({ where: { id: b.id, status: 'PENDING' }, data: { status: approve ? 'APPROVED' : 'DECLINED' } });
  if (!count) return back(path, 'That request was already handled.');
  if (approve) {
    const made = await prisma.class.create({ data: { batchId: b.batchId, scheduledAt: b.at, topic: 'Extra class' } });
    await classesChanged(b.batchId);
    await sendClassInvite(made.id, 'new');
  }
  await logActivity('class', `${approve ? 'Approved' : 'Declined'} ${b.student.name}'s extra class in ${b.batch.name}`);
  const m = extraClassDecided(b.student.name, b.batch.name, b.at, approve);
  await sendEmails([b.student], m.subject, m.html);
  revalidatePath(path);
  back(path, approve ? 'Approved: the class is on the schedule.' : 'Declined. The student has been told.');
}
