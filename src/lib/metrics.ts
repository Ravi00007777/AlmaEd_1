// Admin → Metrics: the numbers an investor (YC) asks for, week by week, worked out from rows the
// site already keeps. Pure, so it is tested without a database (test/metrics.test.ts).

/** Something a student did, and when: a doubt, a game round, a class session, a message. */
export type Activity = { studentId: string; at: Date };
export type Payment = { studentId: string; amount: number; paidAt: Date };

export type Week = {
  start: Date; // Monday 00:00 IST
  active: number; // students who did anything this week
  retained: number | null; // share of last week's active students active again (null: none last week)
  newStudents: number;
  liveClasses: number;
  aiDoubts: number;
  gameRounds: number;
  firstTry: number | null; // share of game rounds right on the first try
  revenue: number;
};

const DAY = 86_400_000;
const IST = 5.5 * 3_600_000;

/** Monday 00:00 IST of the week `at` falls in. */
export function weekOf(at: Date): Date {
  const ist = new Date(at.getTime() + IST);
  const monday = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - ((ist.getUTCDay() + 6) % 7) * DAY;
  return new Date(monday - IST);
}

export function weeklyMetrics(input: {
  now: Date;
  weeks: number;
  activity: Activity[];
  signups: Date[];
  liveClasses: Date[];
  aiDoubts: Date[];
  gameRounds: { at: Date; firstTry: boolean }[];
  payments: Payment[];
}): Week[] {
  const first = weekOf(input.now).getTime() - (input.weeks - 1) * 7 * DAY;
  const index = (d: Date) => Math.floor((weekOf(d).getTime() - first) / (7 * DAY));
  const rows = Array.from({ length: input.weeks }, (_, i) => ({
    start: new Date(first + i * 7 * DAY),
    students: new Set<string>(),
    newStudents: 0,
    liveClasses: 0,
    aiDoubts: 0,
    rounds: 0,
    right: 0,
    revenue: 0,
  }));
  const at = (d: Date) => rows[index(d)];
  for (const a of input.activity) at(a.at)?.students.add(a.studentId);
  for (const d of input.signups) at(d) && at(d)!.newStudents++;
  for (const d of input.liveClasses) if (d <= input.now && at(d)) at(d)!.liveClasses++;
  for (const d of input.aiDoubts) at(d) && at(d)!.aiDoubts++;
  for (const g of input.gameRounds) {
    const r = at(g.at);
    if (!r) continue;
    r.rounds++;
    if (g.firstTry) r.right++;
  }
  for (const p of input.payments) at(p.paidAt) && (at(p.paidAt)!.revenue += p.amount);
  return rows.map((r, i) => {
    const before = rows[i - 1]?.students;
    return {
      start: r.start,
      active: r.students.size,
      retained: before && before.size ? [...before].filter((s) => r.students.has(s)).length / before.size : null,
      newStudents: r.newStudents,
      liveClasses: r.liveClasses,
      aiDoubts: r.aiDoubts,
      gameRounds: r.rounds,
      firstTry: r.rounds ? r.right / r.rounds : null,
      revenue: r.revenue,
    };
  });
}

/** Week-on-week change, as a share (0.2 = +20%); null when last week had nothing to compare with. */
export const growth = (now: number, before: number) => (before > 0 ? (now - before) / before : null);

/** Students who paid in the last 30 days. */
export const payingStudents = (payments: Payment[], now: Date) =>
  new Set(payments.filter((p) => now.getTime() - p.paidAt.getTime() <= 30 * DAY).map((p) => p.studentId)).size;
