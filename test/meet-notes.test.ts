import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanLines, teacherShare } from '../src/lib/meet-notes';

test('cleanLines: keeps known speakers, drops names and contact details', () => {
  const lines = cleanLines([
    { s: 'Teacher', t: ' Today: fractions ' },
    { s: 'Ravi Kumar', t: 'my name leaks' },
    { s: 'Student 2', t: 'call me on 98765 43210 or a@b.com' },
    { s: 'Student', t: '' },
  ]);
  assert.deepEqual(lines, [
    { s: 'Teacher', t: 'Today: fractions' },
    { s: 'Student 2', t: 'call me on [removed] or [removed]' },
  ]);
  assert.deepEqual(cleanLines('nope'), []);
});

test('teacherShare: % of words by the teacher', () => {
  assert.equal(teacherShare([{ s: 'Teacher', t: 'one two three' }, { s: 'Student', t: 'four' }]), 75);
  assert.equal(teacherShare([]), 0);
});
