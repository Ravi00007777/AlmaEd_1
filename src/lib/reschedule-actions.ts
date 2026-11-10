'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { moveClass } from '@/lib/class-move';
import { rescheduleProblem } from '@/lib/reschedule';
import { dayBlocked } from '@/lib/availability';
import { formatIst, istYmd } from '@/lib/ist';
import { rescheduleApproved, rescheduleDeclined, rescheduleRequested } from '@/lib/email-templates';
import { logActivity } from '@/lib/activity';

const HOUR = 3600e3;
const base = () => (process.env.NEXTAUTH_URL || '').replace(/\/$/, '');

// The teacher's other classes around `to` (any batch of theirs, or ones they take).
const clashesFor = async (teacherId: string, classId: string, to: Date) =>
  (
    await prisma.class.findMany({
      where: {
        id: { not: classId },
        status: 'SCHEDULED',
        scheduledAt: { gt: new Date(to.getTime() - HOUR), lt: new Date(to.getTime() + HOUR) },
        OR: [{ takenById: teacherId }, { takenById: null, batch: { teacherId } }],
      },
      select: { scheduledAt: true },
    })
  ).map((c) => c.scheduledAt);

// A holiday or the teacher's leave on the new day.
const blockedDay = async (teacherId: string, to: Date) => {
  const ymd = istYmd(to);
  const [holidays, leaves] = await Promise.all([
    prisma.holiday.findMany({ where: { date: ymd } }),
    prisma.teacherLeave.findMany({ where: { teacherId, from: { lte: ymd }, to: { gte: ymd } } }),
  ]);
  const why = dayBlocked(ymd, teacherId, holidays, leaves);
  return why && `That day is blocked (${why}).`;
};

const back = (path: string, msg: string) => redirect(`${path}?reschedule=${encodeURIComponent(msg)}`);

/** A student of the batch, or its teacher, asks to move an upcoming class. */
export async function requestReschedule(formData: FormData) {
  const session = await auth();
  const role = session?.user.role;
  if (role !== 'STUDENT' && role !== 'TEACHER') return;
  const userId = session!.user.id;
  const path = role === 'STUDENT' ? '/student' : '/teacher/classes';
  const when = String(formData.get('newAt') ?? '');
  const to = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(when) ? new Date(`${when}:00+05:30`) : new Date(NaN);
  const reason = String(formData.get('reason') ?? '').trim().slice(0, 300) || null;

  const cls = await prisma.class.findUnique({
    where: { id: String(formData.get('classId') ?? '') },
    select: {
      id: true,
      status: true,
      scheduledAt: true,
      batch: { select: { name: true, teacherId: true, archivedAt: true, teacher: { select: { name: true, email: true, altEmails: true } }, students: { select: { studentId: true } } } },
      rescheduleRequests: { where: { status: 'PENDING' }, select: { id: true } },
    },
  });
  const allowed = cls && !cls.batch.archivedAt && (role === 'STUDENT' ? cls.batch.students.some((s) => s.studentId === userId) : cls.batch.teacherId === userId);
  if (!cls || !allowed || cls.status !== 'SCHEDULED') return back(path, 'That class can’t be moved.');
  if (cls.rescheduleRequests.length) return back(path, 'This class already has a request waiting for approval.');
  const problem =
    rescheduleProblem({ now: new Date(), from: cls.scheduledAt, to, clashes: await clashesFor(cls.batch.teacherId, cls.id, to) }) ?? (await blockedDay(cls.batch.teacherId, to));
  if (problem) return back(path, problem);

  await prisma.rescheduleRequest.create({ data: { classId: cls.id, requestedById: userId, newAt: to, reason } });
  await logActivity('reschedule', `Asked to move ${cls.batch.name} from ${formatIst(cls.scheduledAt)} to ${formatIst(to)}`);

  // A student's request goes to the batch's teacher, and every request to the admins.
  const admins = await prisma.user.findMany({ where: { role: 'ADMIN', isActive: true }, select: { name: true, email: true, altEmails: true } });
  const move = { batch: cls.batch.name, from: cls.scheduledAt, to };
  const requester = session!.user.name ?? 'Someone';
  const approvers = role === 'STUDENT' ? [{ ...cls.batch.teacher, path: '/teacher/classes' }, ...admins.map((a) => ({ ...a, path: '/admin/reschedules' }))] : admins.map((a) => ({ ...a, path: '/admin/reschedules' }));
  await Promise.all(approvers.map((a) => sendEmails([a], `Request to move a class: ${cls.batch.name}`, rescheduleRequested(a.name, requester, move, reason, `${base()}${a.path}`))));

  revalidatePath(path);
  back(path, 'Request sent. You’ll get an email once it’s approved.');
}

/** Admin, or the batch's teacher for a student's request, approves or declines. */
export async function decideReschedule(formData: FormData) {
  const session = await auth();
  const role = session?.user.role;
  if (role !== 'ADMIN' && role !== 'TEACHER') return;
  const userId = session!.user.id;
  const path = role === 'ADMIN' ? '/admin/reschedules' : '/teacher/classes';
  const approve = formData.get('decision') === 'approve';

  const req = await prisma.rescheduleRequest.findUnique({
    where: { id: String(formData.get('id') ?? '') },
    select: {
      id: true,
      status: true,
      newAt: true,
      requestedBy: { select: { name: true, email: true, altEmails: true, role: true } },
      class: {
        select: {
          id: true,
          batchId: true,
          slotId: true,
          status: true,
          scheduledAt: true,
          batch: {
            select: {
              name: true,
              teacherId: true,
              teacher: { select: { email: true, altEmails: true } },
              students: { select: { student: { select: { email: true, altEmails: true } } } },
            },
          },
        },
      },
    },
  });
  if (!req || req.status !== 'PENDING') return back(path, 'That request was already handled.');
  if (role === 'TEACHER' && (req.class.batch.teacherId !== userId || req.requestedBy.role !== 'STUDENT')) return;
  const move = { batch: req.class.batch.name, from: req.class.scheduledAt, to: req.newAt };

  if (approve) {
    // Checked again: time has passed and other classes may have moved since the request.
    const problem =
      req.class.status !== 'SCHEDULED'
        ? 'the class is no longer scheduled.'
        : req.newAt <= new Date()
          ? 'the new time has already passed.'
          : (await clashesFor(req.class.batch.teacherId, req.class.id, req.newAt)).length
            ? 'the teacher has another class at that time.'
            : await blockedDay(req.class.batch.teacherId, req.newAt);
    if (problem) return back(path, `Can’t approve: ${problem}`);
  }
  // Only a still-pending request flips, so two people deciding at once can't both act.
  const { count } = await prisma.rescheduleRequest.updateMany({
    where: { id: req.id, status: 'PENDING' },
    data: { status: approve ? 'APPROVED' : 'DECLINED', decidedById: userId, decidedAt: new Date() },
  });
  if (!count) return back(path, 'That request was already handled.');
  if (approve) await moveClass(req.class, req.newAt);
  await logActivity('reschedule', `${approve ? 'Approved' : 'Declined'} ${req.requestedBy.name}'s request to move ${req.class.batch.name} from ${formatIst(req.class.scheduledAt)} to ${formatIst(req.newAt)}`);

  if (approve) {
    const people = [req.class.batch.teacher, ...req.class.batch.students.map((s) => s.student)];
    await sendEmails(people, `Class moved: ${req.class.batch.name}`, rescheduleApproved(move));
  } else {
    await sendEmails([req.requestedBy], `Class time unchanged: ${req.class.batch.name}`, rescheduleDeclined(req.requestedBy.name, move));
  }

  revalidatePath(path);
  revalidatePath(`/admin/batches/${req.class.batchId}`);
  back(path, approve ? 'Approved: the class has moved and everyone was emailed.' : 'Declined: the requester was emailed.');
}
