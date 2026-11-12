import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatIst } from '@/lib/ist';

export const ACTIVITY_KINDS = ['class', 'payment', 'reschedule', 'payout', 'holiday', 'leave', 'agreement'] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

// Admin → Activity: who changed what. Best-effort: a failed log line never fails the action.
export async function logActivity(kind: ActivityKind, text: string) {
  try {
    const session = await auth();
    await prisma.activityLog.create({ data: { actorId: session?.user.id ?? null, kind, text: text.slice(0, 500) } });
  } catch (e) {
    console.error('[activity] not logged', e);
  }
}

// "Batch 7A, Tue 12 Nov 2026, 5:00 pm IST": a class for a log line.
export const classLabel = async (classId: string) => {
  const c = await prisma.class.findUnique({ where: { id: classId }, select: { scheduledAt: true, batch: { select: { name: true } } } });
  return c ? `${c.batch.name}, ${formatIst(c.scheduledAt)}` : 'a class';
};
