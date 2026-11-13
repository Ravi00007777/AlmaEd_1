import { classesByTeacher } from '@/lib/payouts';

// Admin → Finance: fees and teacher payouts month by month (IST).

/** "2026-11" for a date, in IST. */
export const istMonth = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 7);

/** The last `n` months, oldest first, ending with this one. */
export function lastMonths(n: number, now = new Date()) {
  const [y, m] = istMonth(now).split('-').map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(y, m - n + i, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  });
}

type Pay = { amount: number; status: string; createdAt: Date };
type Payout = { teacherId: string; month: string; amount: number };
type PayClass = Parameters<typeof classesByTeacher>[0][number];

/**
 * Per month: fees requested that month, received or still pending; and payouts, marked paid or
 * still due (classes taken × rate, for teachers not yet marked paid that month).
 */
export function financeByMonth(months: string[], payments: Pay[], payouts: Payout[], classes: PayClass[], rates: Map<string, number>, now = new Date()) {
  return months.map((ym) => {
    const fees = payments.filter((p) => istMonth(p.createdAt) === ym);
    const sum = (ps: Pay[]) => ps.reduce((n, p) => n + p.amount, 0);
    const paidRows = payouts.filter((p) => p.month === ym);
    const paidTo = new Set(paidRows.map((p) => p.teacherId));
    let due = 0;
    for (const [teacherId, n] of classesByTeacher(classes.filter((c) => istMonth(c.scheduledAt) === ym), now)) {
      if (!paidTo.has(teacherId)) due += n * (rates.get(teacherId) ?? 0);
    }
    return {
      ym,
      collected: sum(fees.filter((p) => p.status === 'PAID')),
      pending: sum(fees.filter((p) => p.status === 'PENDING')),
      paidOut: paidRows.reduce((n, p) => n + p.amount, 0),
      due,
    };
  });
}
