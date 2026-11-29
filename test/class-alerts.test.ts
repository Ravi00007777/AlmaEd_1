import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alertDue } from '../src/lib/class-alerts';

test('alertDue: each window, and nothing between them', () => {
  assert.equal(alertDue(24 * 60), null);
  assert.equal(alertDue(241), null);
  assert.equal(alertDue(240)?.kind, '4h');
  assert.equal(alertDue(226)?.kind, '4h');
  assert.equal(alertDue(225), null);
  assert.equal(alertDue(120), null);
  assert.equal(alertDue(60)?.kind, '1h');
  assert.equal(alertDue(45), null);
  assert.equal(alertDue(30), null);
  assert.equal(alertDue(10)?.kind, '10m');
  assert.equal(alertDue(1)?.kind, '10m');
  assert.equal(alertDue(0), null);
});
