import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toCheck } from '../src/lib/work-check';

const mark = (box_2d: number[], extra = {}) => ({ box_2d, shape: 'circle', role: 'error', note: 'Are the bottoms the same?', fix: '1/3 + 1/4 = 7/12', ...extra });

test('a reply becomes a check: boxes ordered and kept on the photo, tiny or bad marks dropped', () => {
  const c = toCheck({
    read_as: ['1/3 + 1/4 = 2/7'],
    verdict: 'mistake',
    headline: 'Mistake in line 1',
    marks: [mark([300, 500, 200, 100]), mark([-50, 900, 120, 1200], { shape: 'check', role: 'ok' }), mark([10, 10, 11, 400]), { shape: 'circle' }],
  });
  assert.ok(c);
  assert.deepEqual(c.marks.map((m) => m.box), [[200, 100, 300, 500], [0, 900, 120, 1000]]);
  assert.equal(c.marks[0]!.fix, '1/3 + 1/4 = 7/12');
});

test('a reply that is not a check is null', () => {
  assert.equal(toCheck({ verdict: 'great' }), null);
  assert.equal(toCheck(null), null);
});

test('at most 6 marks, long notes cut', () => {
  const c = toCheck({ read_as: [], verdict: 'correct', headline: 'All correct!', marks: Array.from({ length: 9 }, () => mark([0, 0, 100, 100], { note: 'x'.repeat(200) })) })!;
  assert.equal(c.marks.length, 6);
  assert.equal(c.marks[0]!.note!.length, 80);
});
