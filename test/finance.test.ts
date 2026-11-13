import { test } from 'node:test';
import assert from 'node:assert/strict';
import { financeByMonth, lastMonths } from '../src/lib/finance';

test('lastMonths: oldest first, across a year end, in IST', () => {
  assert.deepEqual(lastMonths(3, new Date('2026-01-31T20:00:00Z')), ['2025-12', '2026-01', '2026-02']);
  assert.deepEqual(lastMonths(2, new Date('2026-11-13T06:00:00Z')), ['2026-10', '2026-11']);
});

test('financeByMonth: fees by request month; payouts paid, else classes × rate due', () => {
  const now = new Date('2026-11-20T00:00:00Z');
  const ended = (at: string, teacherId: string) => ({ status: 'COMPLETED', scheduledAt: new Date(at), takenById: null, batch: { teacherId } });
  const rows = financeByMonth(
    ['2026-10', '2026-11'],
    [
      { amount: 1000, status: 'PAID', createdAt: new Date('2026-10-05T10:00:00Z') },
      { amount: 500, status: 'PENDING', createdAt: new Date('2026-10-31T20:00:00Z') }, // 1 Nov in IST
      { amount: 300, status: 'PENDING', createdAt: new Date('2026-11-02T10:00:00Z') },
    ],
    [{ teacherId: 't1', month: '2026-10', amount: 900 }],
    [ended('2026-10-10T10:00:00Z', 't1'), ended('2026-10-11T10:00:00Z', 't2'), ended('2026-11-03T10:00:00Z', 't1')],
    new Map([['t1', 400], ['t2', 250]]),
    now,
  );
  assert.deepEqual(rows, [
    { ym: '2026-10', collected: 1000, pending: 0, paidOut: 900, due: 250 },
    { ym: '2026-11', collected: 0, pending: 800, paidOut: 0, due: 400 },
  ]);
});
