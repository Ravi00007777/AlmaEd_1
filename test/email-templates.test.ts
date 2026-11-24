import { test } from 'node:test';
import assert from 'node:assert/strict';
import { studentReminder, teacherReminder } from '../src/lib/email-templates';

const at = new Date('2026-10-08T12:00:00Z'); // 5:30 pm IST
const now = new Date('2026-10-08T11:32:00Z'); // 28 minutes before
const link = 'https://meet.google.com/abc-defg-hij';

test('the student reminder greets the student, gives the time and Meet link, never the topic', () => {
  const { subject, html } = studentReminder(['Aarav Kumar'], { at, topic: 'Quadratic equations', link }, now);
  assert.equal(subject, 'Your class starts at 5:30 PM (IST)');
  assert.match(html, /Dear Aarav,/);
  assert.match(html, /starts in 28 minutes, at <strong>5:30 PM \(IST\)<\/strong>/);
  assert.doesNotMatch(html, /Quadratic|topic/i);
  assert.match(html, /href="https:\/\/meet\.google\.com\/abc-defg-hij"[^>]*>Join Google Meet</);
});

test('a test still reads as a test, without its topic', () => {
  const t = studentReminder(['Riya'], { at, topic: 'Test: Algebra', link }, now);
  assert.equal(t.subject, 'Your test starts at 5:30 PM (IST)');
  assert.doesNotMatch(t.html, /Algebra/);
  assert.doesNotMatch(studentReminder(['Riya'], { at, topic: null, link }, now).html, /topic/);
});

test('the teacher reminder greets the teacher and names the students', () => {
  const { subject, html } = teacherReminder('Ravi Sharma', ['Aarav Kumar', 'Riya Sen'], { at, topic: 'Fractions', link }, now);
  assert.equal(subject, 'Your class with Aarav and Riya starts at 5:30 PM (IST)');
  assert.match(html, /Dear Ravi,/);
  assert.doesNotMatch(html, /Fractions/);
});

test('the 2-minute reminder says join now, with the link, for students and the teacher', async () => {
  const { startingReminder } = await import('../src/lib/email-templates');
  const s = startingReminder(['Aarav Kumar'], { at, topic: 'Fractions', link }, undefined);
  assert.equal(s.subject, 'Your class starts in 2 minutes: join now');
  assert.match(s.html, /Dear Aarav,/);
  assert.match(s.html, /href="https:\/\/meet\.google\.com\/abc-defg-hij"/);
  assert.doesNotMatch(s.html, /Fractions/);
  const t = startingReminder(['Aarav Kumar', 'Riya Sen'], { at, topic: 'Test: Algebra', link }, 'Ravi Sharma');
  assert.equal(t.subject, 'Your test with Aarav and Riya starts in 2 minutes: join now');
  assert.match(t.html, /Dear Ravi,/);
});

test('a family abroad also sees the class time in their own time zone', () => {
  const r = { at: new Date('2026-11-21T13:30:00Z'), topic: null, link: 'https://meet.google.com/abc-defg-hij' };
  const there = studentReminder(['Riya'], { ...r, tz: 'America/New_York' }, new Date('2026-11-21T13:00:00Z'));
  assert.match(there.subject, /7:00\sPM \(IST\), Sat, 8:30\sam your time/i);
  assert.doesNotMatch(studentReminder(['Riya'], { ...r, tz: 'Asia/Kolkata' }).subject, /your time/);
  assert.doesNotMatch(studentReminder(['Riya'], r).subject, /your time/);
});

test('classAlert: a 4-hour reminder past midnight says tomorrow, a same-day one today', async () => {
  const { classAlert } = await import('../src/lib/email-templates');
  const late = { at: new Date('2026-11-24T19:30:00Z'), topic: null, link }; // 1:00 am IST, 25 Nov
  assert.match(classAlert('in about 4 hours', ['Riya'], late, undefined, null, new Date('2026-11-24T15:30:00Z')).html, /tomorrow, Wednesday, 25 November 2026/); // 9 pm IST, 24 Nov
  assert.match(classAlert('in about 4 hours', ['Riya'], { ...late, at: new Date('2026-11-24T13:30:00Z') }, undefined, null, new Date('2026-11-24T09:30:00Z')).html, /is today at/);
});
