import { CLASS_MINUTES } from '@/lib/class-status';

type C = { id: string; scheduledAt: Date; takenById: string | null; batch: { teacherId: string } };

// Pairs of classes the same teacher (the one taking it, else the batch's) has within a class
// length of each other.
export function conflicts<T extends C>(classes: T[], minutes = CLASS_MINUTES) {
  const byTeacher = new Map<string, T[]>();
  for (const c of classes) {
    const t = c.takenById ?? c.batch.teacherId;
    byTeacher.set(t, [...(byTeacher.get(t) ?? []), c]);
  }
  const pairs: [T, T][] = [];
  for (const list of byTeacher.values()) {
    list.sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length && list[j].scheduledAt.getTime() - list[i].scheduledAt.getTime() < minutes * 60e3; j++) pairs.push([list[i], list[j]]);
  }
  return pairs.sort((a, b) => a[0].scheduledAt.getTime() - b[0].scheduledAt.getTime());
}
