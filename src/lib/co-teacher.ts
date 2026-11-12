import { prisma } from '@/lib/prisma';

// Batches a teacher teaches: their own, or ones admin added them to as co-teacher.
export const teachesBatch = (userId: string) => ({ OR: [{ teacherId: userId }, { coTeachers: { some: { teacherId: userId } } }] });

export const isCoTeacher = async (batchId: string, teacherId: string) =>
  Boolean(await prisma.batchCoTeacher.findUnique({ where: { batchId_teacherId: { batchId, teacherId } } }));
