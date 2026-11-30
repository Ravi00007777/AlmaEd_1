import { randomUUID } from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { MAIN } from '@/lib/calendar-plan';

// Moves a class to another time. A weekly class keeps its slot's time as cancelled, or the weekly
// top-up would bring it back; the moved class is a one-off at the new time, with the old one's
// topic, own Meet link and in-person address unless `data` changes them. Reminders reset. Its event
// in an admin's main calendar goes with it (that date's event moves, keeping the admin's text),
// rather than being deleted and made again. Returns the id of the class now at the new time.
export async function moveClass(cls: { id: string; batchId: string; slotId: string | null }, to: Date, data: { topic?: string | null; meetLink?: string | null } = {}): Promise<string> {
  if (cls.slotId) {
    const old = await prisma.class.findUnique({ where: { id: cls.id }, select: { topic: true, meetLink: true, location: { select: { address: true } } } });
    const id = randomUUID(); // made here so its event row can move to it in the same transaction
    await prisma.$transaction([
      prisma.class.update({ where: { id: cls.id }, data: { status: 'CANCELLED' } }),
      prisma.class.create({
        data: {
          id,
          batchId: cls.batchId,
          scheduledAt: to,
          topic: old?.topic,
          meetLink: old?.meetLink,
          ...data,
          ...(old?.location && { location: { create: { address: old.location.address } } }),
        },
      }),
      prisma.calendarEvent.updateMany({ where: { classId: cls.id, calendarId: MAIN }, data: { classId: id, hash: '' } }),
    ]);
    return id;
  }
  await prisma.class.update({
    where: { id: cls.id },
    data: { ...data, scheduledAt: to, reminderSentAt: null, teacherWaRemindedAt: null, lastCallSentAt: null, lastCallWaAt: null },
  });
  return cls.id;
}
