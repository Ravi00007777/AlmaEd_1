import { prisma } from '@/lib/prisma';

// Siblings share a familyId in family_members; admin links them (lib/family-actions.ts).

/** The other children in a student's family (none if they aren't linked). */
export async function siblingIds(studentId: string) {
  const me = await prisma.familyMember.findUnique({ where: { studentId } });
  if (!me) return [];
  const all = await prisma.familyMember.findMany({ where: { familyId: me.familyId, studentId: { not: studentId } }, select: { studentId: true } });
  return all.map((m) => m.studentId);
}
