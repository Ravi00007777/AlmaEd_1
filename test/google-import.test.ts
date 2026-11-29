import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importRows, importTopic } from '../src/lib/google-import';
import type { GoogleEvent } from '../src/lib/google-calendar';

const batches = [
  { id: 'b5', name: 'Class 5' },
  { id: 'b5m', name: 'Class 5 Maths' },
  { id: 'b8', name: 'Class 8 Science' },
];
const ev = (title: string, start: string, more: Partial<GoogleEvent> = {}): GoogleEvent => ({
  id: title,
  title,
  start: new Date(start),
  end: new Date(new Date(start).getTime() + 3600e3),
  allDay: false,
  ...more,
});

test('timed events become rows soonest first, each with the longest batch name in its title', () => {
  const rows = importRows(
    [
      ev('class 8 science: Light', '2026-12-03T17:30:00+05:30'),
      ev('Class 5 Maths - Fractions', '2026-12-01T17:30:00+05:30', { meet: 'https://meet.google.com/abc-defg-hij' }),
      ev('Dentist', '2026-12-02T10:00:00+05:30'),
      ev('Class 5 holiday', '2026-12-04T00:00:00+05:30', { allDay: true }),
    ],
    batches,
  );
  assert.deepEqual(
    rows.map((r) => [r.scheduledAt.toISOString(), r.batchId, r.meetLink]),
    [
      ['2026-12-01T12:00:00.000Z', 'b5m', 'https://meet.google.com/abc-defg-hij'],
      ['2026-12-02T04:30:00.000Z', null, null],
      ['2026-12-03T12:00:00.000Z', 'b8', null],
    ],
  );
});

test('only an https Meet link is kept', () => {
  assert.equal(importRows([ev('x', '2026-12-01T10:00:00Z', { meet: 'javascript:alert(1)' })], batches)[0]!.meetLink, null);
});

test('the topic is the title without the batch name and its separators', () => {
  assert.equal(importTopic('Class 5 Maths - Fractions', 'Class 5 Maths'), 'Fractions');
  assert.equal(importTopic('Fractions | class 5 maths', 'Class 5 Maths'), 'Fractions');
  assert.equal(importTopic('Class 5 Maths', 'Class 5 Maths'), null);
  assert.equal(importTopic('Weekend doubt class', 'Class 8 Science'), 'Weekend doubt class');
});
