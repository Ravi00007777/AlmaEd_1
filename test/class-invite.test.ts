import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classInvite } from '../src/lib/ics';
import { classInviteEmail } from '../src/lib/email-templates';

const base = {
  id: 'c1',
  start: new Date('2026-11-28T16:30:00Z'),
  minutes: 60,
  summary: 'AlmaED Class · VishwasSir: Graphs; trees, and more',
  description: 'Topic: Graphs\n\nTeam AlmaED',
  location: 'https://meet.google.com/abc-defg-hij',
  url: 'https://meet.google.com/abc-defg-hij',
  organizer: 'almaed021@gmail.com',
  attendee: 'parent@example.com',
  now: new Date('2026-11-20T10:00:00Z'),
};
// Folded lines joined back, as calendar apps read them.
const unfold = (ics: string) => ics.replace(/\r\n /g, '');
const seq = (ics: string) => Number(/SEQUENCE:(\d+)/.exec(ics)![1]);

test('a new or moved class is a REQUEST for the class UID, with a 30-minute alarm', () => {
  const ics = classInvite({ ...base, method: 'REQUEST' });
  const lines = unfold(ics).split('\r\n');
  for (const l of ['METHOD:REQUEST', 'UID:class-c1@almaed', 'DTSTART:20261128T163000Z', 'DTEND:20261128T173000Z', 'STATUS:CONFIRMED', 'TRIGGER:-PT30M']) {
    assert.ok(lines.includes(l), l);
  }
  assert.ok(lines.includes('ATTENDEE;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=FALSE:mailto:parent@example.com'));
  assert.ok(lines.includes('SUMMARY:AlmaED Class · VishwasSir: Graphs\\; trees\\, and more'), 'semicolons and commas escaped');
  assert.ok(ics.split('\r\n').every((l) => Buffer.byteLength(l, 'utf8') <= 75), 'lines folded at 75 octets');
});

test('a cancellation keeps the UID, says CANCELLED, has no alarm, and outranks the earlier invite', () => {
  const first = classInvite({ ...base, method: 'REQUEST' });
  const ics = unfold(classInvite({ ...base, method: 'CANCEL', now: new Date('2026-11-20T10:05:00Z') }));
  assert.ok(ics.includes('METHOD:CANCEL') && ics.includes('STATUS:CANCELLED') && ics.includes('UID:class-c1@almaed'));
  assert.ok(!ics.includes('VALARM'));
  assert.ok(seq(ics) > seq(first));
});

test("the emails' subjects follow Google Calendar's", () => {
  const c = { batch: 'VishwasSir', at: new Date('2026-11-28T16:30:00Z'), topic: 'Test: Graphs', link: 'https://meet.google.com/abc' };
  assert.ok(classInviteEmail('new', c).subject.startsWith('Invitation: VishwasSir @ '));
  const moved = classInviteEmail('moved', { ...c, was: new Date('2026-11-27T16:30:00Z') });
  assert.ok(moved.subject.startsWith('Updated invitation: VishwasSir @ '));
  assert.ok(moved.html.includes('This test has moved') && moved.html.includes('>Was<'));
  const cancelled = classInviteEmail('cancelled', c);
  assert.ok(cancelled.subject.startsWith('Cancelled: VishwasSir @ ') && !cancelled.html.includes('meet.google.com'));
});
