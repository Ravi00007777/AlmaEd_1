import { prisma } from '@/lib/prisma';

// Moves a class to another time. A weekly class keeps its slot's time as cancelled, or the weekly
// top-up would bring it back; the moved class is a one-off at the new time. Reminders reset.
export async function moveClass(cls: { id: string; batchId: string; slotId: string | null }, to: Date, data: { topic?: string | null; meetLink?: string | null } = {}) {
  if (cls.slotId) {
    await prisma.$transaction([
      prisma.class.update({ where: { id: cls.id }, data: { status: 'CANCELLED' } }),
      prisma.class.create({ data: { batchId: cls.batchId, scheduledAt: to, ...data } }),
    ]);
  } else {
    await prisma.class.update({
      where: { id: cls.id },
      data: { ...data, scheduledAt: to, reminderSentAt: null, teacherWaRemindedAt: null, lastCallSentAt: null, lastCallWaAt: null },
    });
  }
}
