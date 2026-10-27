import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHECKS, CHECK_LESSON, learningGain, mark } from '../src/lib/fraction-check';

test('the two checks test the same skills, each question with one right answer', () => {
  assert.deepEqual(CHECKS.pre.map((q) => q.skill), CHECKS.post.map((q) => q.skill));
  for (const q of [...CHECKS.pre, ...CHECKS.post]) {
    assert.ok(q.answer >= 0 && q.answer < q.options.length, q.question);
    assert.equal(new Set(q.options).size, q.options.length, q.question);
  }
  // Not the same questions twice: the after-check can't be passed from memory.
  for (const [i, q] of CHECKS.pre.entries()) assert.notEqual(q.question, CHECKS.post[i]!.question);
});

test('marking and the learning gain', () => {
  assert.deepEqual(mark('pre', [0, 1, 1, 2, 1]), [true, true, true, true, true]);
  assert.deepEqual(mark('pre', [1, 1]), [false, true, false, false, false]);
  const t1 = new Date('2026-10-27T05:00:00Z');
  const t2 = new Date('2026-10-27T06:00:00Z');
  const rows = (studentId: string, kind: 'pre' | 'post', at: Date, right: number) =>
    Array.from({ length: 5 }, (_, i) => ({ studentId, lessonId: CHECK_LESSON[kind], solved: i < right, at }));
  const g = learningGain([...rows('a', 'pre', t1, 2), ...rows('a', 'post', t2, 5), ...rows('b', 'pre', t1, 3), ...rows('b', 'post', t2, 4), ...rows('c', 'pre', t1, 1)]);
  assert.equal(g.students, 2);
  assert.equal(g.tookPre, 3);
  assert.equal(g.pre, 0.5); // (2/5 + 3/5) / 2
  assert.equal(g.post, 0.9); // (5/5 + 4/5) / 2
});

test('the check in Hindi and Hinglish keeps the same answers', async () => {
  const { checkIn } = await import('../src/lib/fraction-check');
  for (const lang of ['hi', 'hinglish'] as const)
    for (const kind of ['pre', 'post'] as const) {
      const en = CHECKS[kind];
      checkIn(kind, lang).forEach((q, i) => {
        assert.equal(q.options.length, en[i]!.options.length);
        // A fraction answer stays the same fraction; a worded one is translated in the same place.
        if (/^\d/.test(en[i]!.options[en[i]!.answer]!)) assert.equal(q.options[q.answer], en[i]!.options[en[i]!.answer]);
        assert.notEqual(q.question, en[i]!.question);
      });
    }
});
