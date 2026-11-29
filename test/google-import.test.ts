import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importRows, importTopic, sameAccount, type GoogleEvent } from '../src/lib/google-import';

const batches = [
  { id: 'b5', name: 'Class 5' },
  { id: 'b5m', name: 'Class 5 Maths' },
  { id: 'b8', name: 'Class 8 Science' },
];
const ev = (e: Partial<GoogleEvent>): GoogleEvent => ({ id: 'x', calendar: 'Work', ...e });

test('timed events become rows soonest first, each with the longest batch name in its title', () => {
  const rows = importRows(
    [
      ev({ summary: 'class 8 science: Light', start: { dateTime: '2026-12-03T17:30:00+05:30' } }),
      ev({ summary: 'Class 5 Maths - Fractions', start: { dateTime: '2026-12-01T17:30:00+05:30' }, hangoutLink: 'https://meet.google.com/abc-defg-hij' }),
      ev({ summary: 'Dentist', start: { dateTime: '2026-12-02T10:00:00+05:30' } }),
      ev({ summary: 'Class 5 holiday', start: { date: '2026-12-04' } }), // all-day: not a class
      ev({ summary: 'Class 5', status: 'cancelled', start: { dateTime: '2026-12-05T17:30:00+05:30' } }),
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

test('a Meet link can also come from the conference details, https only', () => {
  const [a, b] = importRows(
    [
      ev({ start: { dateTime: '2026-12-01T10:00:00Z' }, conferenceData: { entryPoints: [{ entryPointType: 'phone', uri: 'tel:+1' }, { entryPointType: 'video', uri: 'https://meet.google.com/x' }] } }),
      ev({ start: { dateTime: '2026-12-02T10:00:00Z' }, hangoutLink: 'javascript:alert(1)' }),
    ],
    batches,
  );
  assert.equal(a!.meetLink, 'https://meet.google.com/x');
  assert.equal(b!.meetLink, null);
});

test('the topic is the title without the batch name and its separators', () => {
  assert.equal(importTopic('Class 5 Maths - Fractions', 'Class 5 Maths'), 'Fractions');
  assert.equal(importTopic('Fractions | class 5 maths', 'Class 5 Maths'), 'Fractions');
  assert.equal(importTopic('Class 5 Maths', 'Class 5 Maths'), null);
  assert.equal(importTopic('Weekend doubt class', 'Class 8 Science'), 'Weekend doubt class');
});

test('the typed email matches the Google account the way Gmail reads addresses', () => {
  assert.ok(sameAccount('Asha.Rao@gmail.com', 'asharao@gmail.com'));
  assert.ok(sameAccount('asharao+classes@googlemail.com', 'asharao@gmail.com'));
  assert.ok(!sameAccount('asha@gmail.com', 'asha2@gmail.com'));
  assert.ok(!sameAccount('asha.rao@school.in', 'asharao@school.in')); // other domains keep their dots
});
