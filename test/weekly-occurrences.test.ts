import { test } from 'node:test';
import assert from 'node:assert/strict';
import { untaken, weeklyOccurrences } from '../src/lib/weekly-occurrences';

// Saturday 26 Sep 2026, 12:00 IST (06:30 UTC).
const now = new Date('2026-09-26T06:30:00Z');
const ist = (d: Date) => d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });

test('a Tuesday 17:30 IST slot gives the next 4 Tuesdays at 17:30 IST', () => {
  const dates = weeklyOccurrences(2, '17:30', now);
  assert.equal(dates.length, 4);
  assert.deepEqual(dates.map(ist), ['Tue, 29 Sept, 17:30', 'Tue, 6 Oct, 17:30', 'Tue, 13 Oct, 17:30', 'Tue, 20 Oct, 17:30']);
  assert.equal(dates[0]!.toISOString(), '2026-09-29T12:00:00.000Z');
});

test("today's slot counts only if it hasn't started yet", () => {
  assert.equal(ist(weeklyOccurrences(6, '18:00', now)[0]!), 'Sat, 26 Sept, 18:00'); // later today
  assert.equal(ist(weeklyOccurrences(6, '09:00', now)[0]!), 'Sat, 3 Oct, 09:00'); // earlier today -> next week
});

test('a slot time its batch already has a class at (imported, one-off, cancelled) gets no second class', () => {
  const t = (iso: string) => new Date(iso);
  const rows = [
    { batchId: 'a', slotId: 's1', scheduledAt: t('2026-09-29T12:00:00Z') },
    { batchId: 'a', slotId: 's1', scheduledAt: t('2026-10-06T12:00:00Z') },
    { batchId: 'b', slotId: 's2', scheduledAt: t('2026-09-29T12:00:00Z') },
  ];
  // Batch a has a one-off at its first slot time; batch b's class at the same instant is another batch's.
  const taken = [{ batchId: 'a', scheduledAt: t('2026-09-29T12:00:00Z') }];
  assert.deepEqual(
    untaken(rows, taken).map((r) => `${r.batchId} ${r.scheduledAt.toISOString()}`),
    ['a 2026-10-06T12:00:00.000Z', 'b 2026-09-29T12:00:00.000Z'],
  );
  assert.equal(untaken(rows, []).length, 3);
});
