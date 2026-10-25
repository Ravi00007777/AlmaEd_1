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
