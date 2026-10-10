import { test } from 'node:test';
import assert from 'node:assert/strict';
import { demoPeople } from '../src/lib/demo';
import { demoConfirmationStudent, demoConfirmationTeacher, demoReminder } from '../src/lib/email-templates';

const teacher = { name: 'Priya Sharma', email: 'priya@x.com', phone: '9876543210' };
const typed = { studentName: 'Aarav Kumar', studentEmail: 'aarav@x.com', studentPhone: null, parentPhone: '9123456780' };

test('a new (typed) student and an existing student come out in the same shape', () => {
  const fresh = demoPeople({ teacher, student: null, ...typed });
  assert.deepEqual(fresh.student, { name: 'Aarav Kumar', emails: ['aarav@x.com'], phone: null, parentPhone: '9123456780' });
  const existing = demoPeople({
    teacher,
    student: { name: 'Riya Sen', email: 'riya@x.com', altEmails: ['mom@x.com'], phone: '9000000001', parentPhone: null },
    studentName: null, studentEmail: null, studentPhone: null, parentPhone: null,
  });
  assert.deepEqual(existing.student.emails, ['riya@x.com', 'mom@x.com']);
  assert.deepEqual(fresh.teacher, { name: 'Priya Sharma', emails: ['priya@x.com'], phone: '9876543210' });
});

const d = { at: new Date('2026-10-12T12:00:00Z'), topic: 'Quadratics', link: 'https://meet.google.com/abc-defg-hij' };

test('the confirmations greet by first name and give the time in IST and the Meet link', () => {
  const s = demoConfirmationStudent('Aarav Kumar', d);
  assert.match(s.subject, /demo class: Monday, 12 October 2026, 5:30 PM \(IST\)/);
  assert.match(s.html, /Dear Aarav,/);
  assert.match(s.html, /Join Google Meet/);
  const t = demoConfirmationTeacher('Priya Sharma', 'Aarav Kumar', d);
  assert.match(t.subject, /^Demo class booked with Aarav:/);
  assert.match(t.html, /Dear Priya,/);
});

test('the 30-minute reminder says how long until it starts', () => {
  const r = demoReminder('student', 'Aarav Kumar', 'Priya Sharma', d, new Date('2026-10-12T11:31:00Z'));
  assert.equal(r.subject, 'Your demo class starts at 5:30 PM (IST)');
  assert.match(r.html, /starts in 29 minutes/);
  assert.match(demoReminder('teacher', 'Priya', 'Aarav Kumar', d).subject, /^Demo class with Aarav starts/);
});
