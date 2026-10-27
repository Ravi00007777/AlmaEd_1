import { test } from 'node:test';
import assert from 'node:assert/strict';
import { growth, payingStudents, weekOf, weeklyMetrics } from '../src/lib/metrics';

const now = new Date('2026-10-28T06:30:00Z'); // Wednesday 12:00 IST

test('weeks start on Monday 00:00 IST', () => {
  assert.equal(weekOf(now).toISOString(), '2026-10-25T18:30:00.000Z'); // Mon 26 Oct 00:00 IST
  assert.equal(weekOf(new Date('2026-10-25T18:29:00Z')).toISOString(), '2026-10-18T18:30:00.000Z'); // Sun 23:59 IST
});

test('weekly metrics: active, retained, new, classes, doubts, games, revenue', () => {
  const lastWeek = new Date('2026-10-20T08:00:00Z');
  const thisWeek = new Date('2026-10-27T08:00:00Z');
  const [before, current] = weeklyMetrics({
    now,
    weeks: 2,
    activity: [
      { studentId: 'a', at: lastWeek },
      { studentId: 'b', at: lastWeek },
      { studentId: 'a', at: thisWeek },
      { studentId: 'a', at: thisWeek },
      { studentId: 'c', at: thisWeek },
    ],
    signups: [thisWeek],
    liveClasses: [lastWeek, thisWeek, new Date('2026-10-30T10:00:00Z')], // the last is still to come
    aiDoubts: [thisWeek, thisWeek],
    gameRounds: [
      { at: thisWeek, firstTry: true },
      { at: thisWeek, firstTry: false },
    ],
    payments: [{ studentId: 'a', amount: 999, paidAt: thisWeek }],
  });
  assert.equal(before!.active, 2);
  assert.equal(before!.retained, null);
  assert.equal(current!.active, 2); // a and c, a counted once
  assert.equal(current!.retained, 0.5); // a of {a, b}
  assert.equal(current!.newStudents, 1);
  assert.equal(current!.liveClasses, 1); // not the class still to come
  assert.equal(current!.aiDoubts, 2);
  assert.equal(current!.gameRounds, 2);
  assert.equal(current!.firstTry, 0.5);
  assert.equal(current!.revenue, 999);
});

test('growth and paying students', () => {
  assert.equal(growth(12, 10), 0.2);
  assert.equal(growth(5, 0), null);
  const p = (studentId: string, days: number) => ({ studentId, amount: 1, paidAt: new Date(now.getTime() - days * 86_400_000) });
  assert.equal(payingStudents([p('a', 3), p('a', 10), p('b', 40)], now), 1);
});
