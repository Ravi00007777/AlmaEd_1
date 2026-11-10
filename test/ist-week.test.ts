import { test } from 'node:test';
import assert from 'node:assert/strict';
import { istWeekStart, istYmd } from '../src/lib/ist';

test('istWeekStart: Monday 00:00 IST of the week', () => {
  assert.equal(istWeekStart('2026-11-12').toISOString(), '2026-11-08T18:30:00.000Z'); // Thu → Mon 9 Nov IST
  assert.equal(istYmd(istWeekStart('2026-11-09')), '2026-11-09'); // a Monday stays
  assert.equal(istYmd(istWeekStart('2026-11-15')), '2026-11-09'); // Sunday belongs to the week before
  // 11:00 pm UTC Sunday is already Monday in IST.
  assert.equal(istYmd(istWeekStart(undefined, new Date('2026-11-15T23:00:00Z'))), '2026-11-16');
  assert.equal(istYmd(istWeekStart('2026-13-45', new Date('2026-11-12T06:00:00Z'))), '2026-11-09'); // bad date → this week
});
