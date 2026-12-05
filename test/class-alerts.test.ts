import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alertDue } from '../src/lib/class-alerts';

test('alertDue: one alert from 30 minutes out until the start, with the real minutes left', () => {
  assert.equal(alertDue(4 * 60), null);
  assert.equal(alertDue(31), null);
  assert.deepEqual(alertDue(30), { kind: '30m', label: 'in 30 minutes' });
  assert.equal(alertDue(29.6)?.label, 'in 30 minutes');
  // Added or moved late, or a missed run: still sent, with the minutes actually left.
  assert.equal(alertDue(12)?.label, 'in 12 minutes');
  assert.equal(alertDue(0.2)?.label, 'in 1 minute');
  assert.equal(alertDue(0), null);
  assert.equal(alertDue(-5), null);
});
