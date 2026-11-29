import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importRows, importTopic, newClassFromGoogle } from '../src/lib/google-import';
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

test('a new event in the admin\'s AlmaED calendar becomes a class only when it can', () => {
  const now = new Date('2026-12-01T00:00:00Z');
  const withLinks = batches.map((b) => ({ ...b, meetLink: `https://meet.google.com/${b.id}` }));
  const at = new Date('2026-12-02T12:00:00Z');
  const add = newClassFromGoogle({ title: 'Class 5 Maths: Fractions', start: at, meet: 'https://meet.google.com/new', repeating: false }, withLinks, now);
  assert.ok(add && !('why' in add));
  assert.deepEqual([add.batch.id, add.scheduledAt, add.topic, add.meetLink], ['b5m', at, 'Fractions', 'https://meet.google.com/new']);
  // The batch's own Meet link isn't copied onto the class.
  const same = newClassFromGoogle({ title: 'Class 8 Science', start: at, meet: 'https://meet.google.com/b8', repeating: false }, withLinks, now);
  assert.ok(same && !('why' in same) && same.meetLink === null && same.topic === null);

  const why = (e: Parameters<typeof newClassFromGoogle>[0]) => {
    const r = newClassFromGoogle(e, withLinks, now);
    return r && 'why' in r ? r.why : r;
  };
  assert.match(String(why({ title: 'Dentist', start: at, repeating: false })), /no batch name/);
  assert.match(String(why({ title: 'Class 5 weekly', start: at, repeating: true })), /repeating/);
  assert.match(String(why({ title: 'Class 5', start: null, repeating: false })), /all-day/);
  assert.match(String(why({ title: 'Class 5', start: new Date('2026-11-30T12:00:00Z'), repeating: false })), /past/);
  // AlmaEd's own events and untitled ones are passed over quietly.
  assert.equal(why({ title: 'AlmaED Class · Asha: Class 5 Maths', start: at, repeating: false }), null);
  assert.equal(why({ title: '✓ Ended · AlmaED Test · Asha', start: at, repeating: false }), null);
  assert.equal(why({ title: '', start: at, repeating: false }), null);
});
