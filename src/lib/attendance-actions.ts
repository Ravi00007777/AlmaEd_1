'use server';

import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import { creditChanges, planAt } from '@/lib/class-credits';

/**
 * Saves a started class's attendance: every student of the batch, ticked = present. Admin, the
 * batch's teacher or the teacher marked as taking it.
 */
export async function saveAttendance(formData: FormData) {
  const session = await auth();
  const role = session?.user.role;
  if (role !== 'ADMIN' && role !== 'TEACHER') return;
  const userId = session!.user.id;
  const cls = await prisma.class.findUnique({
    where: { id: String(formData.get('classId') ?? '') },
    select: { id: true, batchId: true, scheduledAt: true, takenById: true, batch: { select: { teacherId: true, students: { select: { studentId: true } } } } },
  });
  if (!cls || cls.scheduledAt > new Date()) return;
  if (role === 'TEACHER' && cls.batch.teacherId !== userId && cls.takenById !== userId) return;

  const present = new Set(formData.getAll('present').map(String));
  const studentIds = cls.batch.students.map((s) => s.studentId);
  // Each class attended uses one class of the student's plan; unmarking gives it back.
  const before = new Map((await prisma.attendance.findMany({ where: { classId: cls.id }, select: { studentId: true, present: true } })).map((a) => [a.studentId, a.present]));
  const changes = creditChanges(before, present, studentIds);
  const plans = changes.size ? await prisma.enrollment.findMany({ where: { studentId: { in: [...changes.keys()] } } }) : [];
  const planUpdates = [...changes].flatMap(([studentId, change]) => {
    const plan = planAt(plans.filter((p) => p.studentId === studentId), cls.scheduledAt);
    if (!plan) return [];
    return [
      prisma.enrollment.updateMany({
        // Never below 0 or above what was bought.
        where: { id: plan.id, classesRemaining: change < 0 ? { gt: 0 } : { lt: plan.classesPurchased } },
        data: { classesRemaining: { increment: change } },
      }),
    ];
  });
  await prisma.$transaction([
    ...planUpdates,
    ...cls.batch.students.map(({ studentId }) =>
      prisma.attendance.upsert({
        where: { classId_studentId: { classId: cls.id, studentId } },
        create: { classId: cls.id, studentId, present: present.has(studentId), markedById: userId },
        update: { present: present.has(studentId), markedById: userId, markedAt: new Date() },
      }),
    ),
  ]);
  revalidatePath('/teacher/classes');
  revalidatePath(`/admin/batches/${cls.batchId}`);
  revalidatePath('/student');
  revalidatePath('/admin/enrollments');
}
