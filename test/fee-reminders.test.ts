import { test } from 'node:test';
import assert from 'node:assert/strict';
import { feeReminderDue } from '../src/lib/fee-reminders';

test('feeReminderDue: every 3 days after the request, 3 times at most', () => {
  const at = new Date('2026-11-01T10:00:00Z');
  const day = (n: number) => new Date(at.getTime() + n * 864e5);
  assert.equal(feeReminderDue(at, [], day(2)), false);
  assert.equal(feeReminderDue(at, [], day(3)), true);
  assert.equal(feeReminderDue(at, [day(3)], day(5)), false);
  assert.equal(feeReminderDue(at, [day(3)], day(6)), true);
  assert.equal(feeReminderDue(at, [day(3), day(6), day(9)], day(30)), false);
});

test('feeReminderDue: with a due date, the first comes the day after it', () => {
  const at = new Date('2026-11-01T10:00:00Z');
  const day = (n: number) => new Date(at.getTime() + n * 864e5);
  assert.equal(feeReminderDue(at, [], day(5), day(10)), false);
  assert.equal(feeReminderDue(at, [], day(11), day(10)), true);
  assert.equal(feeReminderDue(at, [day(11)], day(13), day(10)), false);
  assert.equal(feeReminderDue(at, [day(11)], day(14), day(10)), true);
});
