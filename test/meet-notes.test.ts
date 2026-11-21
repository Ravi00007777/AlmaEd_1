import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lastPieces, scrub, teacherShare, type Analysis } from '../src/lib/meet-notes';
import { band, teacherScorecards } from '../src/lib/class-reports';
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

test('band: a flag admin marked not true stops counting', () => {
  const flags = [{ level: 'critical' as const, what: 'off-platform', quote: '' }];
  assert.equal(band({ score: 90, flags }), 'Critical');
  assert.equal(band({ score: 90, flags, review: { at: '2026-11-21T10:00:00Z', notTrue: [0] } }), 'Healthy');
});

test('teacherScorecards: health, weekly trend, bands, on time, measures, top flag', () => {
  const now = new Date('2026-11-21T12:00:00Z');
  const daysAgo = (d: number) => new Date(now.getTime() - d * 864e5);
  const m = (rapport: number, studentTalk: number) => ({ rapport, studentTalk, clarity: 7, checking: 6, pacing: 8 });
  const r = (d: number, a: Partial<Analysis>, teacherId = 't1') => ({
    teacherId,
    teacher: teacherId === 't1' ? 'Asha' : 'Bina',
    at: daysAgo(d),
    a: { summary: '', topics: [], studentQuestions: [], homework: '', engagement: '', strengths: [], improve: [], teacherShare: null, ...a } as Analysis,
  });
  const cards = teacherScorecards(
    [
      r(1, { score: 90, measures: m(9, 3), joinedAt: new Date(daysAgo(1).getTime() + 60e3).toISOString() }), // on time
      r(2, { score: 80, measures: m(9, 5), joinedAt: new Date(daysAgo(2).getTime() + 10 * 60e3).toISOString(), flags: [{ level: 'monitor', what: 'Talked over student', quote: '' }] }),
      r(9, { score: 60, flags: [{ level: 'review', what: 'talked over student', quote: '' }] }),
      r(3, { score: 95 }, 't2'),
    ],
    now,
  );
  assert.deepEqual(cards.map((c) => c.teacher), ['Asha', 'Bina']); // worst average first
  const asha = cards[0];
  assert.equal(asha.avg, 77);
  assert.deepEqual([asha.thisWeek, asha.lastWeek, asha.trend], [85, 60, 'Improving']);
  assert.deepEqual(asha.bands, { Critical: 0, Review: 1, Monitor: 1, Healthy: 1 });
  assert.equal(asha.onTime, 50);
  assert.deepEqual([asha.strongest, asha.weakest], ['rapport', 'studentTalk']);
  assert.deepEqual(asha.topFlag, { what: 'talked over student', times: 2 });
  assert.deepEqual([cards[1].trend, cards[1].onTime, cards[1].strongest], [null, null, null]);
});
