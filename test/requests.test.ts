import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renewalDue, unusedValue } from '../src/lib/requests';

test('renewals: few classes left or ending soon', () => {
  const now = new Date('2026-11-10T00:00:00Z');
  const far = new Date('2027-02-01T00:00:00Z');
  assert.equal(renewalDue({ classesRemaining: 2, endsAt: far }, now), true);
  assert.equal(renewalDue({ classesRemaining: 10, endsAt: new Date('2026-11-20T00:00:00Z') }, now), true);
  assert.equal(renewalDue({ classesRemaining: 10, endsAt: far }, now), false);
});

test('unused classes value: per-class cost times classes left, never more than paid', () => {
  assert.equal(unusedValue(12000, 24, 6), 3000);
  assert.equal(unusedValue(12000, 24, 30), 12000);
  assert.equal(unusedValue(12000, 0, 5), 0);
});
