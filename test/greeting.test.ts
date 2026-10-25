import { test } from 'node:test';
import assert from 'node:assert/strict';
import { greeting } from '../src/lib/greeting';

test('greeting: by the hour in IST, first name only', () => {
  assert.equal(greeting('Ravi Kumar', new Date('2026-10-25T03:00:00Z')), 'Good morning, Ravi'); // 8:30 IST
  assert.equal(greeting('Asha', new Date('2026-10-25T08:00:00Z')), 'Good afternoon, Asha'); // 13:30 IST
  assert.equal(greeting('Asha', new Date('2026-10-25T13:00:00Z')), 'Good evening, Asha'); // 18:30 IST
  assert.equal(greeting('', new Date('2026-10-25T20:00:00Z')), 'Good evening'); // 01:30 IST
});
