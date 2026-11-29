import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarRange, DAY, inputValue, lanes, minuteOf, msOf, stepDate, ymdOf } from '../src/lib/calendar-layout';

const at = (iso: string) => Date.parse(iso);

test('IST dates and minutes, across UTC midnight', () => {
  assert.equal(ymdOf(at('2026-11-24T18:30:00Z')), '2026-11-25'); // 00:00 IST
  assert.equal(ymdOf(at('2026-11-24T18:29:00Z')), '2026-11-24');
  assert.equal(minuteOf(at('2026-11-25T23:30:00+05:30')), 23 * 60 + 30);
  assert.equal(msOf('2026-11-25', 23 * 60 + 30), at('2026-11-25T23:30:00+05:30'));
  assert.equal(inputValue(at('2026-11-25T23:30:00+05:30')), '2026-11-25T23:30');
});

test('views: a day, Monday to Sunday, whole weeks of the month', () => {
  assert.deepEqual(calendarRange('day', '2026-11-25'), { ymd: '2026-11-25', start: msOf('2026-11-25'), days: 1 });
  assert.deepEqual(calendarRange('week', '2026-11-25'), { ymd: '2026-11-25', start: msOf('2026-11-23'), days: 7 });
  assert.deepEqual(calendarRange('schedule', '2026-11-25'), { ymd: '2026-11-25', start: msOf('2026-11-23'), days: 7 });
  // November 2026: Sunday the 1st to Monday the 30th, so Mon 26 Oct to Sun 6 Dec.
  const month = calendarRange('month', '2026-11-25');
  assert.equal(ymdOf(month.start), '2026-10-26');
  assert.equal(ymdOf(month.start + (month.days - 1) * DAY), '2026-12-06');
  // A bad date falls back to today.
  assert.equal(calendarRange('day', '2026-13-45', at('2026-11-20T10:00:00+05:30')).ymd, '2026-11-20');
  assert.equal(calendarRange('day', 'soon', at('2026-11-20T10:00:00+05:30')).ymd, '2026-11-20');
  assert.equal(stepDate('month', '2026-01-31', -1), '2025-12-01');
  assert.equal(stepDate('week', '2026-11-25', 1), '2026-12-02');
  assert.equal(stepDate('schedule', '2026-11-25', -1), '2026-11-18');
});

test('overlapping classes share the width; the next free lane is reused', () => {
  const h = (n: number) => n * 3600e3;
  const out = lanes([
    { id: 'a', start: h(10), end: h(11) },
    { id: 'b', start: h(10.5), end: h(11.5) },
    { id: 'c', start: h(11), end: h(12) },
    { id: 'd', start: h(13), end: h(14) },
  ]);
  assert.deepEqual(out.get('a'), { lane: 0, of: 2 });
  assert.deepEqual(out.get('b'), { lane: 1, of: 2 });
  assert.deepEqual(out.get('c'), { lane: 0, of: 2 });
  assert.deepEqual(out.get('d'), { lane: 0, of: 1 });
});
