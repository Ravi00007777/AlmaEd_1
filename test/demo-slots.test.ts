import { test } from 'node:test';
import assert from 'node:assert/strict';
import { demoSlots } from '../src/lib/demo-slots';

// Thu 12 Nov 2026, 10:00 IST.
const now = new Date('2026-11-12T10:00:00+05:30');

test('demoSlots: hourly starts inside free hours, from tomorrow, minus batch slots, holidays and leave', () => {
  const windows = [{ teacherId: 'a', weekday: 5, start: '16:00', end: '19:00' }]; // Fridays
  const iso = (ds: Date[]) => ds.map((d) => d.toISOString());
  assert.deepEqual(iso(demoSlots(windows, [], [], [], now, 7)), ['2026-11-13T10:30:00.000Z', '2026-11-13T11:30:00.000Z', '2026-11-13T12:30:00.000Z']);
  assert.equal(demoSlots(windows, [{ teacherId: 'a', weekday: 5, time: '17:00' }], [], [], now, 7).length, 2);
  assert.equal(demoSlots(windows, [], [{ date: '2026-11-13', name: 'X' }], [], now, 7).length, 0);
  assert.equal(demoSlots(windows, [], [], [{ teacherId: 'a', from: '2026-11-13', to: '2026-11-13' }], now, 7).length, 0);
  assert.equal(demoSlots(windows, [], [], [], now, 14).length, 6); // two Fridays
});
