import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trialAllows, trialDaysLeft, trialEnd, trialOver } from '../src/lib/trial';

test('a 7-day trial: days left, over, and only the AI classes', () => {
  const start = new Date('2026-10-27T10:00:00Z');
  const end = trialEnd(start);
  assert.equal(end.toISOString(), '2026-11-03T10:00:00.000Z');
  assert.equal(trialDaysLeft(end, start), 7);
  assert.equal(trialDaysLeft(end, new Date('2026-11-03T09:00:00Z')), 1); // the last hours count as a day
  assert.equal(trialDaysLeft(end, new Date('2026-11-04T00:00:00Z')), 0);
  assert.equal(trialOver(end, new Date('2026-11-03T10:00:00Z')), true);
  assert.equal(trialOver(end, start), false);
  assert.equal(trialOver(null), false); // not a trial account
  assert.ok(trialAllows('/student/ai-class'));
  assert.ok(!trialAllows('/student'));
  assert.ok(!trialAllows('/student/payments'));
  assert.ok(!trialAllows('/student/ai-classroom-x'));
});
