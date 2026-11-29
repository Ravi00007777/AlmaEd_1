import { prisma } from '@/lib/prisma';

// Moves a class to another time. A weekly class keeps its slot's time as cancelled, or the weekly
// top-up would bring it back; the moved class is a one-off at the new time, with the old one's
// topic, own Meet link and in-person address unless `data` changes them. Reminders reset.
// Returns the id of the class now at the new time.
export async function moveClass(cls: { id: string; batchId: string; slotId: string | null }, to: Date, data: { topic?: string | null; meetLink?: string | null } = {}): Promise<string> {
  if (cls.slotId) {
    const old = await prisma.class.findUnique({ where: { id: cls.id }, select: { topic: true, meetLink: true, location: { select: { address: true } } } });
    const [, made] = await prisma.$transaction([
      prisma.class.update({ where: { id: cls.id }, data: { status: 'CANCELLED' } }),
      prisma.class.create({
        data: {
          batchId: cls.batchId,
          scheduledAt: to,
          topic: old?.topic,
          meetLink: old?.meetLink,
          ...data,
          ...(old?.location && { location: { create: { address: old.location.address } } }),
        },
      }),
    ]);
    return made.id;
  }
  await prisma.class.update({
    where: { id: cls.id },
    data: { ...data, scheduledAt: to, reminderSentAt: null, teacherWaRemindedAt: null, lastCallSentAt: null, lastCallWaAt: null },
  });
  return cls.id;
}
