import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alertDue, missedChannels, nightDue, quietCancel } from '../src/lib/class-alerts';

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

test('missedChannels: email always, WhatsApp only with Send reminders on, for the class time', () => {
  const at = new Date('2026-12-03T13:30:00Z');
  const createdAt = new Date('2026-09-30T00:00:00Z');
  const base = { scheduledAt: at, createdAt, whatsapp: true };
  // Nothing went out.
  assert.deepEqual(missedChannels({ ...base, sent: [] }), ['email', 'WhatsApp']);
  assert.deepEqual(missedChannels({ ...base, sent: [{ kind: '30m', at }, { kind: 'wa-30m', at }] }), []);
  // Older kinds count; "notes" or "report" claims are not reminders.
  assert.deepEqual(missedChannels({ ...base, sent: [{ kind: '10m', at }, { kind: 'wa-10m', at }, { kind: 'notes', at }] }), []);
  assert.deepEqual(missedChannels({ ...base, whatsapp: false, sent: [{ kind: 'notes', at }] }), ['email']);
  // A claim for the old time of a moved class doesn't count.
  assert.deepEqual(missedChannels({ ...base, sent: [{ kind: '30m', at: new Date(at.getTime() - 3600e3) }, { kind: 'wa-30m', at }] }), ['email']);
  // The evening-before WhatsApp isn't the one before the class.
  assert.deepEqual(missedChannels({ ...base, sent: [{ kind: '30m', at }, { kind: 'night', at }, { kind: 'wa-night', at }] }), ['WhatsApp']);
  // Added 3 minutes before the start: never due one.
  assert.deepEqual(missedChannels({ ...base, createdAt: new Date(at.getTime() - 3 * 60e3), sent: [] }), []);
});

test('quietCancel: a cancel more than 30 minutes ahead sends nothing, closer in it is told', () => {
  const at = new Date('2026-12-10T00:30:00Z');
  const before = (min: number) => new Date(at.getTime() - min * 60e3);
  assert.equal(quietCancel(at, before(24 * 60)), true);
  assert.equal(quietCancel(at, before(31)), true);
  assert.equal(quietCancel(at, before(30)), false);
  assert.equal(quietCancel(at, before(5)), false);
});

test('nightDue: tomorrow morning\'s classes, from 8:30 pm to 11 pm IST the evening before', () => {
  const ist = (s: string) => new Date(`${s}+05:30`);
  const six = ist('2026-12-11T06:00:00');
  assert.equal(nightDue(six, ist('2026-12-10T20:30:00')), true);
  assert.equal(nightDue(six, ist('2026-12-10T22:59:00')), true);
  assert.equal(nightDue(six, ist('2026-12-10T20:29:00')), false); // too early
  assert.equal(nightDue(six, ist('2026-12-10T23:00:00')), false); // too late: the 30-minute one covers it
  assert.equal(nightDue(ist('2026-12-11T11:59:00'), ist('2026-12-10T21:00:00')), true);
  assert.equal(nightDue(ist('2026-12-11T12:00:00'), ist('2026-12-10T21:00:00')), false); // afternoon
  assert.equal(nightDue(ist('2026-12-12T06:00:00'), ist('2026-12-10T21:00:00')), false); // the day after
  assert.equal(nightDue(ist('2026-12-10T22:30:00'), ist('2026-12-10T21:00:00')), false); // tonight
});
