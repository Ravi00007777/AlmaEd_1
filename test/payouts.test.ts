import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classesByTeacher, monthRange } from '../src/lib/payouts';

test('monthRange: IST month bounds, December rolls over, bad input → this month', () => {
  const nov = monthRange('2026-11');
  assert.equal(nov.start.toISOString(), '2026-10-31T18:30:00.000Z');
  assert.equal(nov.end.toISOString(), '2026-11-30T18:30:00.000Z');
  assert.equal(monthRange('2026-12').end.toISOString(), '2026-12-31T18:30:00.000Z');
  assert.equal(monthRange('2026-13', new Date('2026-11-30T19:00:00Z')).ym, '2026-12'); // already 1 Dec in IST
});

test('classesByTeacher: ended classes only, credited to the one who took it', () => {
  const now = new Date('2026-11-10T12:00:00Z');
  const c = (status: string, at: string, takenById: string | null = null) => ({ status, scheduledAt: new Date(at), takenById, batch: { teacherId: 'a' } });
  const counts = classesByTeacher(
    [
      c('SCHEDULED', '2026-11-09T12:00:00Z'), // ended → a
      c('COMPLETED', '2026-11-10T11:30:00Z'), // marked ended early → a
      c('SCHEDULED', '2026-11-08T12:00:00Z', 'b'), // taken by b
      c('CANCELLED', '2026-11-07T12:00:00Z'),
      c('SCHEDULED', '2026-11-10T11:30:00Z'), // still running
    ],
    now,
  );
  assert.deepEqual(Object.fromEntries(counts), { a: 2, b: 1 });
});
