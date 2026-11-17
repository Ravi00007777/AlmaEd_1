import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanLines, teacherShare } from '../src/lib/meet-notes';
import { band } from '../src/lib/class-reports';
import { classTitle } from '../src/lib/ai-settings';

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

test('band: critical flag first, then score and flags', () => {
  const f = (level: 'critical' | 'review' | 'monitor') => ({ level, what: 'x', quote: '' });
  assert.equal(band({}), null); // reports made before scores
  assert.equal(band({ score: 95, flags: [f('critical')] }), 'Critical');
  assert.equal(band({ score: 90, flags: [f('review')] }), 'Review');
  assert.equal(band({ score: 55, flags: [] }), 'Review');
  assert.equal(band({ score: 75, flags: [] }), 'Monitor');
  assert.equal(band({ score: 90, flags: [f('monitor')] }), 'Monitor');
  assert.equal(band({ score: 90, flags: [] }), 'Healthy');
});

test('classTitle: first two topics, trimmed, at most 80 characters', () => {
  assert.equal(classTitle([' Fractions ', 'Decimals', 'Percent']), 'Fractions, Decimals');
  assert.equal(classTitle([]), '');
  assert.equal(classTitle(['x'.repeat(100)]).length, 80);
});
