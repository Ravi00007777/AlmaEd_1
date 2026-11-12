import { prisma } from '@/lib/prisma';
import { demoSlots } from '@/lib/demo-slots';
import { istYmd } from '@/lib/ist';

// Not a server-actions file: only server code calls this.
/** A teacher's free hour-long times in the next 14 days (weekly free hours less batch slots, holidays and leave). */
export async function teacherSlots(teacherId: string) {
  const today = istYmd(new Date());
  const [windows, slots, holidays, leaves] = await Promise.all([
    prisma.teacherAvailability.findMany({ where: { teacherId } }),
    prisma.weeklySlot.findMany({ where: { batch: { archivedAt: null, teacherId } }, select: { weekday: true, time: true } }),
    prisma.holiday.findMany({ where: { date: { gte: today } } }),
    prisma.teacherLeave.findMany({ where: { teacherId, to: { gte: today } } }),
  ]);
  return demoSlots(windows, slots.map((s) => ({ teacherId, ...s })), holidays, leaves);
}
