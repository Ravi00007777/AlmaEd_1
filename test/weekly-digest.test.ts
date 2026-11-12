import { test } from 'node:test';
import assert from 'node:assert/strict';
import { digestWeek } from '../src/lib/weekly-digest';

test('digestWeek: Sundays from 6 pm IST, keyed by that week\'s Monday', () => {
  assert.equal(digestWeek(new Date('2026-11-15T12:29:00Z')), null); // Sun 5:59 pm IST
  assert.equal(digestWeek(new Date('2026-11-15T12:30:00Z')), '2026-11-09'); // Sun 6 pm IST
  assert.equal(digestWeek(new Date('2026-11-15T18:29:00Z')), '2026-11-09'); // Sun 11:59 pm IST
  assert.equal(digestWeek(new Date('2026-11-15T18:30:00Z')), null); // Mon 12 am IST
});
