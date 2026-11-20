'use server';

import { revalidatePath } from 'next/cache';
import { classesChanged } from '@/lib/classes-changed';
import { sendClassInvite } from '@/lib/class-invite';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { moveClass } from '@/lib/class-move';
import { canDecide, rescheduleProblem } from '@/lib/reschedule';
import { ADMIN_ONLY_PREFIX, adminOnlyStudents, clampLateAlert, clampRules, SCHEDULE_KEYS, scheduleRules } from '@/lib/reschedule-rules';
import { clashesFor, blockedDay } from '@/lib/class-clash';
import { formatIst } from '@/lib/ist';
import { rescheduleDeclined, rescheduleRequested } from '@/lib/email-templates';
import { logActivity } from '@/lib/activity';
import { teacherRestrictions } from '@/lib/teacher-restrictions';

const base = () => (process.env.NEXTAUTH_URL || '').replace(/\/$/, '');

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
  if (role === 'TEACHER' && (await teacherRestrictions()).scheduling) return back(path, 'Class times are changed by admin. Please ask them.');

  const cls = await prisma.class.findUnique({
    where: { id: String(formData.get('classId') ?? '') },
    select: {
      id: true,
      status: true,
      scheduledAt: true,
      batch: {
        select: {
          name: true,
          teacherId: true,
          archivedAt: true,
          teacher: { select: { name: true, email: true, altEmails: true } },
          students: { select: { studentId: true, student: { select: { name: true, email: true, altEmails: true } } } },
        },
      },
      rescheduleRequests: { where: { status: 'PENDING' }, select: { id: true } },
    },
  });
  const allowed = cls && !cls.batch.archivedAt && (role === 'STUDENT' ? cls.batch.students.some((s) => s.studentId === userId) : cls.batch.teacherId === userId);
  if (!cls || !allowed || cls.status !== 'SCHEDULED') return back(path, 'That class can’t be moved.');
  if (cls.rescheduleRequests.length) return back(path, 'This class already has a request waiting for approval.');
  const problem =
    rescheduleProblem({ now: new Date(), from: cls.scheduledAt, to, clashes: await clashesFor(cls.batch.teacherId, cls.id, to), rules: await scheduleRules() }) ??
    (await blockedDay(cls.batch.teacherId, to));
  if (problem) return back(path, problem);

  await prisma.rescheduleRequest.create({ data: { classId: cls.id, requestedById: userId, newAt: to, reason } });
  await logActivity('reschedule', `Asked to move ${cls.batch.name} from ${formatIst(cls.scheduledAt)} to ${formatIst(to)}`);

  // The other side of the class (when they may approve it without admin), and every request to the admins.
  const admins = await prisma.user.findMany({ where: { role: 'ADMIN', isActive: true }, select: { name: true, email: true, altEmails: true } });
  const move = { batch: cls.batch.name, from: cls.scheduledAt, to };
  const requester = session!.user.name ?? 'Someone';
  const rules = { adminOnly: await adminOnlyStudents(), noScheduling: (await teacherRestrictions()).scheduling };
  const req = { requestedByRole: role, teacherId: cls.batch.teacherId, studentIds: cls.batch.students.map((s) => s.studentId) };
  const other =
    role === 'STUDENT'
      ? canDecide({ role: 'TEACHER', id: cls.batch.teacherId }, req, rules) && [{ ...cls.batch.teacher, path: '/teacher/classes' }]
      : canDecide({ role: 'STUDENT', id: req.studentIds[0] ?? '' }, req, rules) && [{ ...cls.batch.students[0].student, path: '/student' }];
  const approvers = [...(other || []), ...admins.map((a) => ({ ...a, path: '/admin/reschedules' }))];
  await Promise.all(approvers.map((a) => sendEmails([a], `Request to move a class: ${cls.batch.name}`, rescheduleRequested(a.name, requester, move, reason, `${base()}${a.path}`))));

  revalidatePath(path);
  back(path, other ? `Request sent to the ${role === 'STUDENT' ? 'teacher' : 'student'}. The class moves once they accept.` : 'Request sent to admin. You’ll get an email once it’s approved.');
}

/** Admin, or the batch's teacher for a student's request, approves or declines. */
export async function decideReschedule(formData: FormData) {
  const session = await auth();
  const role = session?.user.role;
  if (role !== 'ADMIN' && role !== 'TEACHER' && role !== 'STUDENT') return;
  const userId = session!.user.id;
  const path = role === 'ADMIN' ? '/admin/reschedules' : role === 'TEACHER' ? '/teacher/classes' : '/student';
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
              students: { select: { studentId: true, student: { select: { email: true, altEmails: true } } } },
            },
          },
        },
      },
    },
  });
  if (!req || req.status !== 'PENDING') return back(path, 'That request was already handled.');
  const rules = { adminOnly: await adminOnlyStudents(), noScheduling: (await teacherRestrictions()).scheduling };
  const parties = { requestedByRole: req.requestedBy.role, teacherId: req.class.batch.teacherId, studentIds: req.class.batch.students.map((s) => s.studentId) };
  if (!canDecide({ role, id: userId }, parties, rules)) return back(path, 'Admin approves this move. They have been told.');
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
  const movedId = approve ? await moveClass(req.class, req.newAt) : null;
  if (approve) await classesChanged(req.class.batchId);
  await logActivity('reschedule', `${approve ? 'Approved' : 'Declined'} ${req.requestedBy.name}'s request to move ${req.class.batch.name} from ${formatIst(req.class.scheduledAt)} to ${formatIst(req.newAt)}`);

  // Approved: the teacher and families get an updated calendar invite for the new time.
  if (movedId) await sendClassInvite(movedId, 'moved', req.class.scheduledAt);
  else {
    await sendEmails([req.requestedBy], `Class time unchanged: ${req.class.batch.name}`, rescheduleDeclined(req.requestedBy.name, move));
  }

  revalidatePath(path);
  revalidatePath('/admin/reschedules');
  revalidatePath(`/admin/batches/${req.class.batchId}`);
  back(path, approve ? 'Approved: the class has moved and everyone was emailed.' : 'Declined: the requester was emailed.');
}

/** Admin: turn "admin approves this student's class moves" on or off. */
export async function setAdminOnly(formData: FormData) {
  if ((await auth())?.user.role !== 'ADMIN') return;
  const studentId = String(formData.get('studentId') ?? '');
  if (!studentId) return;
  const key = `${ADMIN_ONLY_PREFIX}${studentId}`;
  if (formData.get('on') === '1') await prisma.appSetting.upsert({ where: { key }, create: { key, value: '1' }, update: {} });
  else await prisma.appSetting.deleteMany({ where: { key } });
  revalidatePath('/admin/reschedules');
}

/** Admin: Reschedules → Rules. */
export async function saveScheduleRules(formData: FormData) {
  if ((await auth())?.user.role !== 'ADMIN') return;
  const { noticeHours, daysAhead } = clampRules(Number(formData.get('noticeHours')), Number(formData.get('daysAhead')));
  const values: Record<string, string | null> = {
    [SCHEDULE_KEYS.noticeHours]: String(noticeHours),
    [SCHEDULE_KEYS.daysAhead]: String(daysAhead),
    [SCHEDULE_KEYS.noStudentCancel]: formData.get('studentCancel') ? null : '1',
    [SCHEDULE_KEYS.lateCancelCharge]: formData.get('lateCancelCharge') ? '1' : null,
    [SCHEDULE_KEYS.lateAlertMinutes]: String(clampLateAlert(Number(formData.get('lateAlertMinutes')))),
  };
  for (const [key, value] of Object.entries(values)) {
    if (value === null) await prisma.appSetting.deleteMany({ where: { key } });
    else await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  }
  await logActivity('reschedule', `Changed the class change rules: ${noticeHours} hours notice, ${daysAhead} days ahead`);
  revalidatePath('/admin/reschedules');
}
