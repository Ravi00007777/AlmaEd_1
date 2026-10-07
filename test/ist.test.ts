import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatIstDayLabel } from '../src/lib/ist';

test('day labels follow the IST calendar day, not the UTC one', () => {
  const now = new Date('2026-10-08T20:00:00Z'); // 1:30 am, 9 Oct IST
  assert.equal(formatIstDayLabel(new Date('2026-10-09T18:00:00Z'), now), 'Today'); // 11:30 pm, 9 Oct IST
  assert.equal(formatIstDayLabel(new Date('2026-10-09T19:00:00Z'), now), 'Tomorrow'); // 12:30 am, 10 Oct IST
  assert.equal(formatIstDayLabel(new Date('2026-10-08T18:00:00Z'), now), 'Thu, 8 Oct'); // 11:30 pm, 8 Oct IST
});
