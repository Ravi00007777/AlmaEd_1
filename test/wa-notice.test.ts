import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classAddedText, classCancelledText, classMovedText, scheduleText } from '../src/lib/wa-notice';

const at = new Date('2026-10-06T11:30:00Z'); // Tue 6 Oct, 5:00 pm IST
const link = 'https://meet.google.com/abc-defg-hij';

test('a new class gives IST time, topic and the batch link when the class has none', () => {
  const t = classAddedText('Maths', { scheduledAt: at, topic: 'Limits' }, link);
  assert.match(t, /New class scheduled: Maths/);
  assert.match(t, /Tue, 6 Oct, 5:00 pm IST/);
  assert.match(t, /Topic: Limits/);
  assert.ok(t.includes(`Join: ${link}`));
});

test("a class's own link wins; no topic line without a topic", () => {
  const t = classAddedText('Maths', { scheduledAt: at, meetLink: 'https://meet.google.com/own' }, link);
  assert.ok(t.includes('Join: https://meet.google.com/own'));
  assert.doesNotMatch(t, /Topic/);
});

test('moved, cancelled and schedule messages', () => {
  const later = new Date('2026-10-07T11:30:00Z');
  assert.match(classMovedText('Maths', at, { scheduledAt: later }, link), /6 Oct, 5:00 pm IST has moved to:\n🗓 Wed, 7 Oct, 5:00 pm IST/);
  assert.match(classCancelledText('Maths', at), /Class cancelled: Maths[\s\S]*Tue, 6 Oct, 5:00 pm IST/);
  const s = scheduleText('Maths', [{ scheduledAt: at, topic: 'Limits' }, { scheduledAt: later }], link);
  assert.equal(s.match(/🗓/g)?.length, 2);
});
