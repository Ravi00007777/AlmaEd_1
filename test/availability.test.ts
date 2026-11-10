import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freeTeachers, toMin } from '../src/lib/availability';

test('toMin: HH:MM only', () => {
  assert.equal(toMin('17:30'), 1050);
  assert.ok(Number.isNaN(toMin('24:00')));
  assert.ok(Number.isNaN(toMin('5:30')));
});

test('freeTeachers: window must cover the class, and no batch class may overlap', () => {
  const windows = [
    { teacherId: 'a', weekday: 2, start: '16:00', end: '20:00' },
    { teacherId: 'b', weekday: 2, start: '17:30', end: '19:00' },
    { teacherId: 'c', weekday: 3, start: '16:00', end: '20:00' },
  ];
  assert.deepEqual([...freeTeachers(windows, [], 2, '17:00', 60)].sort(), ['a']); // b starts too late, c wrong day
  assert.deepEqual([...freeTeachers(windows, [], 2, '17:30', 90)].sort(), ['a', 'b']); // ends exactly at 19:00
  assert.deepEqual([...freeTeachers(windows, [{ teacherId: 'a', weekday: 2, time: '16:30' }], 2, '17:00', 60)], []); // 16:30–17:30 overlaps
  assert.deepEqual([...freeTeachers(windows, [{ teacherId: 'a', weekday: 2, time: '16:00' }], 2, '17:00', 60)], ['a']); // 16:00–17:00 just ends
});
