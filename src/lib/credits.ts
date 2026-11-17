import { prisma } from '@/lib/prisma';
import { classEnded } from '@/lib/class-status';

export const LOW_CREDITS = 2;

// Prepaid class credits. A pack adds classes; a pack with a minus number is an adjustment that
// takes credits off (a late cancellation, a double class). Each class that ends uses one, unless
// admin's credit rules (Admin → Class credits) skip classes the student missed or the teacher
// never started. Settings are AppSettings, there only while switched away from the default.
export const CREDIT_RULE_KEYS = { noChargeAbsent: 'credits.noChargeAbsent', noChargeNotStarted: 'credits.noChargeNotStarted', familyAlert: 'credits.familyAlert' } as const;
export type CreditRules = { chargeAbsent: boolean; chargeNotStarted: boolean; familyAlert: boolean };
export const DEFAULT_RULES: CreditRules = { chargeAbsent: true, chargeNotStarted: true, familyAlert: false };

export async function creditRules(): Promise<CreditRules> {
  const on = new Set((await prisma.appSetting.findMany({ where: { key: { in: Object.values(CREDIT_RULE_KEYS) } }, select: { key: true } })).map((r) => r.key));
  return { chargeAbsent: !on.has(CREDIT_RULE_KEYS.noChargeAbsent), chargeNotStarted: !on.has(CREDIT_RULE_KEYS.noChargeNotStarted), familyAlert: on.has(CREDIT_RULE_KEYS.familyAlert) };
}

// absent: this student was marked absent. notStarted: an online class nobody started with
// "Start class and recording".
type CClass = { status: string; scheduledAt: Date; absent?: boolean; notStarted?: boolean };

/** Why an ended class isn't charged under the rules, or null when it uses a credit. */
export function notCharged(c: CClass, rules: CreditRules = DEFAULT_RULES) {
  if (c.absent && !rules.chargeAbsent) return 'absent, not charged';
  if (c.notStarted && !rules.chargeNotStarted) return 'not started, not charged';
  return null;
}

// Classes left: every pack's classes, less adjustments and the charged classes that ended since the first pack.
export function creditsLeft(packs: { classes: number; createdAt: Date }[], classes: CClass[], now = new Date(), rules: CreditRules = DEFAULT_RULES) {
  if (packs.length === 0) return null;
  const since = Math.min(...packs.map((p) => p.createdAt.getTime()));
  const bought = packs.reduce((n, p) => n + Math.max(p.classes, 0), 0);
  const taken = packs.reduce((n, p) => n - Math.min(p.classes, 0), 0);
  const used = taken + classes.filter((c) => c.scheduledAt.getTime() >= since && classEnded(c, now) && !notCharged(c, rules)).length;
  return { bought, used, left: bought - used };
}

// One student's view of each class: their attendance mark, and whether an online class was started.
const classSelect = (studentId?: string) => ({
  status: true,
  scheduledAt: true,
  recording: { select: { id: true } },
  location: { select: { classId: true } },
  attendance: { where: studentId ? { studentId } : undefined, select: { studentId: true, present: true } },
});
const forStudent = (c: { status: string; scheduledAt: Date; recording: unknown; location: unknown; attendance: { studentId: string; present: boolean }[] }, studentId: string) => ({
  status: c.status,
  scheduledAt: c.scheduledAt,
  absent: c.attendance.some((a) => a.studentId === studentId && !a.present),
  notStarted: !c.location && !c.recording,
});

/** Balances for every student with a pack (or just `studentIds`). `latest` is their newest pack (not an adjustment). */
export async function creditBalances(studentIds?: string[]) {
  const packs = await prisma.creditPack.findMany({ where: studentIds ? { studentId: { in: studentIds } } : {}, orderBy: { createdAt: 'asc' } });
  const ids = [...new Set(packs.map((p) => p.studentId))];
  if (ids.length === 0) return new Map<string, { bought: number; used: number; left: number; latest: (typeof packs)[number] }>();
  const since = new Date(Math.min(...packs.map((p) => p.createdAt.getTime())));
  const [classes, rules] = await Promise.all([
    prisma.class.findMany({
      where: { scheduledAt: { gte: since, lte: new Date() }, status: { in: ['SCHEDULED', 'COMPLETED'] }, batch: { students: { some: { studentId: { in: ids } } } } },
      select: { ...classSelect(), batch: { select: { students: { select: { studentId: true } } } } },
    }),
    creditRules(),
  ]);
  return new Map(
    ids.map((id) => {
      const mine = packs.filter((p) => p.studentId === id);
      const r = creditsLeft(mine, classes.filter((c) => c.batch.students.some((s) => s.studentId === id)).map((c) => forStudent(c, id)), new Date(), rules)!;
      return [id, { ...r, latest: mine.filter((p) => p.classes > 0).at(-1) ?? mine[mine.length - 1] }];
    }),
  );
}

type LedgerPack = { classes: number; createdAt: Date; note: string | null };
type LedgerClass = CClass & { batch: { name: string } };

/** Every credit change, newest first: packs (+n), adjustments (−n), classes (−1, or 0 when the rules skip them), with the balance after each. */
export function creditLedger(packs: LedgerPack[], classes: LedgerClass[], now = new Date(), rules: CreditRules = DEFAULT_RULES) {
  if (packs.length === 0) return [];
  const since = Math.min(...packs.map((p) => p.createdAt.getTime()));
  const rows = [
    ...packs.map((p) => ({ at: p.createdAt, change: p.classes, label: `${p.classes > 0 ? 'Pack added' : 'Adjusted'}${p.note ? ` · ${p.note}` : ''}` })),
    ...classes
      .filter((c) => c.scheduledAt.getTime() >= since && classEnded(c, now))
      .map((c) => {
        const why = notCharged(c, rules);
        return { at: c.scheduledAt, change: why ? 0 : -1, label: `Class · ${c.batch.name}${why ? ` (${why})` : ''}` };
      }),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());
  let left = 0;
  return rows.map((r) => ({ ...r, left: (left += r.change) })).reverse();
}

/** One student's credit history (see creditLedger). */
export async function creditHistory(studentId: string) {
  const packs = await prisma.creditPack.findMany({ where: { studentId }, orderBy: { createdAt: 'asc' } });
  if (packs.length === 0) return [];
  const [classes, rules] = await Promise.all([
    prisma.class.findMany({
      where: { scheduledAt: { gte: packs[0].createdAt, lte: new Date() }, status: { in: ['SCHEDULED', 'COMPLETED'] }, batch: { students: { some: { studentId } } } },
      select: { ...classSelect(studentId), batch: { select: { name: true } } },
    }),
    creditRules(),
  ]);
  return creditLedger(packs, classes.map((c) => ({ ...forStudent(c, studentId), batch: c.batch })), new Date(), rules);
}
