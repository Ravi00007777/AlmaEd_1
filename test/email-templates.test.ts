import { test } from 'node:test';
import assert from 'node:assert/strict';
import { studentReminder, teacherReminder } from '../src/lib/email-templates';

const at = new Date('2026-10-08T12:00:00Z'); // 5:30 pm IST
const now = new Date('2026-10-08T11:32:00Z'); // 28 minutes before
const link = 'https://meet.google.com/abc-defg-hij';

test('the student reminder greets the student, gives topic, time and Meet link', () => {
  const { subject, html } = studentReminder(['Aarav Kumar'], { at, topic: 'Quadratic equations', link }, now);
  assert.equal(subject, 'Your class starts at 5:30 PM (IST): Quadratic equations');
  assert.match(html, /Dear Aarav,/);
  assert.match(html, /starts in 28 minutes, at <strong>5:30 PM \(IST\)<\/strong>/);
  assert.match(html, /Today’s topic: <strong>Quadratic equations<\/strong>/);
  assert.match(html, /href="https:\/\/meet\.google\.com\/abc-defg-hij"[^>]*>Join Google Meet</);
});

test('a test reads as a test, and a missing topic leaves no topic line', () => {
  assert.match(studentReminder(['Riya'], { at, topic: 'Test: Algebra', link }, now).subject, /^Your test starts/);
  assert.doesNotMatch(studentReminder(['Riya'], { at, topic: null, link }, now).html, /topic/);
});

test('the teacher reminder greets the teacher and names the students', () => {
  const { subject, html } = teacherReminder('Ravi Sharma', ['Aarav Kumar', 'Riya Sen'], { at, topic: null, link }, now);
  assert.equal(subject, 'Your class with Aarav and Riya starts at 5:30 PM (IST)');
  assert.match(html, /Dear Ravi,/);
});
