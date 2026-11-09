// Attendance and plans (docs/ROADMAP.md, Phase 2 item 9): a class attended uses one class of the
// student's plan; unmarking it gives it back. Pure, tested in test/class-credits.test.ts.

/** Per student: -1 when newly marked present (uses a class), +1 when no longer present (gives one back). */
export function creditChanges(before: Map<string, boolean>, present: Set<string>, studentIds: string[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const id of studentIds) {
    const was = before.get(id) === true;
    const now = present.has(id);
    if (was !== now) out.set(id, now ? -1 : 1);
  }
  return out;
}

/** The plan a class counts against: the latest one running at the class's time. */
export function planAt<T extends { startsAt: Date; endsAt: Date; createdAt: Date }>(plans: T[], at: Date): T | undefined {
  return plans
    .filter((p) => p.startsAt <= at && at < p.endsAt)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
}
