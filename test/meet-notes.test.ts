import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lastPieces, scrub, teacherShare } from '../src/lib/meet-notes';
import { band } from '../src/lib/class-reports';
import { classTitle } from '../src/lib/ai-settings';

test('scrub: drops contact details', () => {
  assert.equal(scrub('call me on 98765 43210 or a@b.com'), 'call me on [removed] or [removed]');
});

test('lastPieces: the newest pieces that fit, oldest first', () => {
  const p = (n: number) => Buffer.alloc(n);
  const pieces = [p(5), p(4), p(3)];
  assert.deepEqual(lastPieces(pieces, 100), pieces);
  assert.deepEqual(lastPieces(pieces, 7), [pieces[1], pieces[2]]);
  assert.deepEqual(lastPieces(pieces, 2), []);
  assert.deepEqual(lastPieces([]), []);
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
