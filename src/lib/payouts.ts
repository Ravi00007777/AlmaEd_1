import { classEnded } from '@/lib/class-status';

// Teacher payouts: classes a teacher took in a month (IST) × their per-class rate.

// "2026-11" → [1 Nov 00:00 IST, 1 Dec 00:00 IST). Anything else → this month.
export function monthRange(ym?: string, now = new Date()): { ym: string; start: Date; end: Date } {
  const m = ym && /^(\d{4})-(0[1-9]|1[0-2])$/.exec(ym);
  const [y, mo] = m ? [Number(m[1]), Number(m[2])] : now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).split('-').map(Number);
  const at = (year: number, month: number) => new Date(`${year}-${String(month).padStart(2, '0')}-01T00:00:00+05:30`);
  return { ym: `${y}-${String(mo).padStart(2, '0')}`, start: at(y, mo), end: mo === 12 ? at(y + 1, 1) : at(y, mo + 1) };
}

type PayClass = { status: string; scheduledAt: Date; takenById: string | null; batch: { teacherId: string } };

// Ended classes per teacher: the one marked as taking it, else the batch's teacher.
export function classesByTeacher(classes: PayClass[], now = new Date()) {
  const counts = new Map<string, number>();
  for (const c of classes) {
    if (!classEnded(c, now)) continue;
    const id = c.takenById ?? c.batch.teacherId;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}
