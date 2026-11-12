'use server';

import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import { isCoTeacher } from '@/lib/co-teacher';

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
  if (role === 'TEACHER' && cls.batch.teacherId !== userId && cls.takenById !== userId && !(await isCoTeacher(cls.batchId, userId))) return;

  const present = new Set(formData.getAll('present').map(String));
  await prisma.$transaction(
    cls.batch.students.map(({ studentId }) =>
      prisma.attendance.upsert({
        where: { classId_studentId: { classId: cls.id, studentId } },
        create: { classId: cls.id, studentId, present: present.has(studentId), markedById: userId },
        update: { present: present.has(studentId), markedById: userId, markedAt: new Date() },
      }),
    ),
  );
  revalidatePath('/teacher/classes');
  revalidatePath(`/admin/batches/${cls.batchId}`);
  revalidatePath('/student');
}
