import { prisma } from '@/lib/prisma';
import { untaken, weeklyOccurrences } from '@/lib/weekly-occurrences';

/**
 * Makes sure every weekly slot (of one batch, or all) has its classes for the next few weeks.
 * Safe to call any time: a class already there - including one admin cancelled, and a one-off
 * at that time in the batch - is left as it is (untaken; (slotId, scheduledAt) is also unique).
 * Returns how many classes were added.
 */
export async function topUpWeeklyClasses(batchId?: string): Promise<number> {
  // A removed (archived) batch gets no new classes.
  const slots = await prisma.weeklySlot.findMany({
    where: { ...(batchId ? { batchId } : {}), batch: { archivedAt: null } },
  });
  const now = new Date();
  const rows = slots.flatMap((slot) =>
    weeklyOccurrences(slot.weekday, slot.time, now).map((scheduledAt) => ({
      batchId: slot.batchId,
      slotId: slot.id,
      scheduledAt,
    })),
  );
  if (rows.length === 0) return 0;
  const taken = await prisma.class.findMany({
    where: { batchId: { in: [...new Set(rows.map((r) => r.batchId))] }, scheduledAt: { in: rows.map((r) => r.scheduledAt) } },
    select: { batchId: true, scheduledAt: true },
  });
  const fresh = untaken(rows, taken);
  if (fresh.length === 0) return 0;
  const { count } = await prisma.class.createMany({ data: fresh, skipDuplicates: true });
  return count;
}
