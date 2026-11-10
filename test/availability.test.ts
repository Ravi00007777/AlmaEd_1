import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayBlocked, freeTeachers, toMin } from '../src/lib/availability';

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

test('dayBlocked: holidays for everyone, leaves for that teacher, inclusive', () => {
  const holidays = [{ date: '2026-11-14', name: 'Diwali' }];
  const leaves = [{ teacherId: 'a', from: '2026-11-20', to: '2026-11-22' }];
  assert.equal(dayBlocked('2026-11-14', 'b', holidays, leaves), 'Diwali (holiday)');
  assert.equal(dayBlocked('2026-11-22', 'a', holidays, leaves), 'Teacher on leave');
  assert.equal(dayBlocked('2026-11-23', 'a', holidays, leaves), null);
  assert.equal(dayBlocked('2026-11-21', 'b', holidays, leaves), null);
});
