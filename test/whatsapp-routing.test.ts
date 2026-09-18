// Pure-logic tests for the WhatsApp relay: who a message is for, and what
// gets stripped out of it. No database, no network — run with `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { route, normalizeTag, type Target } from '../src/lib/whatsapp/routing';
import { redact, toJid, assertSafeOutbound } from '../src/lib/whatsapp/redact';
import { notesDueAt, resultDueAt } from '../src/lib/whatsapp/schedule';

const diyaMath: Target = { kind: 'student', tag: 'diya', batchId: 'b1', studentId: 's1', studentName: 'Diya', batchName: 'Math 8' };
const rohanMath: Target = { kind: 'student', tag: 'rohan', batchId: 'b1', studentId: 's2', studentName: 'Rohan', batchName: 'Math 8' };
const mathBatch: Target = { kind: 'batch', tag: 'math8', batchId: 'b1', batchName: 'Math 8' };
const many = [mathBatch, diyaMath, rohanMath];

test('one student: no tag needed', () => {
  const r = route([diyaMath], 'homework done?', null, 'student');
  assert.equal(r.kind, 'send');
  assert.deepEqual(r.kind === 'send' && [r.target.tag, r.body], ['diya', 'homework done?']);
});

test('several students: asks instead of guessing', () => {
  const r = route(many, 'homework done?', null, 'student');
  assert.equal(r.kind, 'ask');
  assert.equal(r.kind === 'ask' && r.reply, 'Which student? Start your message with #math8 or #diya or #rohan.');
});

test('#tag picks the target and is removed from the message', () => {
  const r = route(many, '#Rohan homework done?', null, 'student');
  assert.equal(r.kind === 'send' && r.target.tag, 'rohan');
  assert.equal(r.kind === 'send' && r.body, 'homework done?');
});

test('batch tag is addressable, unknown tag is refused', () => {
  assert.equal(route(many, '#math8 test on Sunday', null, 'student').kind, 'send');
  const bad = route(many, '#kabir hi', null, 'student');
  assert.equal(bad.kind === 'ask' && bad.reply, 'No student or batch has the tag #kabir. Use #math8 or #diya or #rohan.');
});

test('swipe-reply goes to the same thread; an ended one is refused, never rerouted', () => {
  const r = route(many, 'great', { batchId: 'b1', studentId: 's2' }, 'student');
  assert.equal(r.kind === 'send' && r.target.tag, 'rohan');

  const ended = route([diyaMath], 'one more thing', { batchId: 'b9', studentId: 's9' }, 'student');
  assert.equal(ended.kind, 'ask');
  assert.equal(ended.kind === 'ask' && ended.reply, 'That conversation has ended, so your message was not sent.');
});

test('#tag beats a swipe-reply, #list answers, no students is explained', () => {
  const r = route(many, '#diya see this', { batchId: 'b1', studentId: 's2' }, 'student');
  assert.equal(r.kind === 'send' && r.target.tag, 'diya');

  const listed = route([diyaMath, mathBatch], '#list', null, 'student');
  assert.equal(listed.kind, 'list');
  assert.equal(listed.kind === 'list' && listed.reply, 'Your tags:\n#diya Diya (Math 8)\n#math8 everyone in Math 8');

  assert.equal(route([], 'hello', null, 'child').kind, 'ask');
});

test('tags: normalised from a name, reserved words and junk rejected', () => {
  assert.equal(normalizeTag('', 'Diya Sharma'), 'diya');
  assert.equal(normalizeTag('#DiyaR', 'Diya Rao'), 'diyar');
  assert.equal(normalizeTag('result', 'X'), null);
  assert.equal(normalizeTag('!!!', ''), null);
  assert.equal(normalizeTag('a'.repeat(21), 'X'), null);
});

test('redaction removes contact details but keeps the message', () => {
  assert.deepEqual(redact('call me on 98765-43210 after class'), {
    text: 'call me on [number removed] after class',
    flagged: false,
  });
  for (const only of ['+91-98765-43210', 'a@b.com', 'wa.me/919876543210']) {
    assert.equal(redact(only).flagged, true, only);
  }
  const keep = 'Class at 5:30 pm, test 45/50, meet.google.com/abc-defg-hij';
  assert.deepEqual(redact(keep), { text: keep, flagged: false });
});

test('phone to JID, and the outbound guard', () => {
  assert.equal(toJid('98765 43210', '91'), '919876543210@s.whatsapp.net');
  assert.equal(toJid('+91 98765 43210'), '919876543210@s.whatsapp.net');
  assert.equal(toJid('98765'), null);
  assert.equal(toJid(null), null);
  assert.throws(() => assertSafeOutbound('pay a@b.com from 9876543210'));
  assert.doesNotThrow(() => assertSafeOutbound('pay a@b.com'));
});

test('follow-up deadlines: notes after 24h, result after the next Sunday test', () => {
  const monday = new Date('2026-09-14T16:30:00+05:30');
  assert.equal(new Date(notesDueAt(monday, 24)).toISOString(), '2026-09-15T11:00:00.000Z');
  // Test Sunday 20 Sep 11:00 IST -> result due Monday 11:00 IST
  assert.equal(new Date(resultDueAt(monday, 24, 11)).toISOString(), '2026-09-21T05:30:00.000Z');
  // A Sunday class waits for the FOLLOWING Sunday's test, not the same day
  const sunday = new Date('2026-09-20T18:00:00+05:30');
  assert.equal(new Date(resultDueAt(sunday, 0, 11)).toISOString(), '2026-09-27T05:30:00.000Z');
});
