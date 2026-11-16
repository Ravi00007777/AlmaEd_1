import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseQuiz, questionText, rightShare, score } from '../src/lib/quiz';

test('parseQuiz: questions, options, the starred answer', () => {
  const r = parseQuiz('Q: 1/2 + 1/4?\n- 1/4\n* 3/4\n\nq: Half of 8?\n* 4\n- 2\n');
  assert.deepEqual(r, {
    questions: [
      { prompt: '1/2 + 1/4?', options: ['1/4', '3/4'], answer: 1 },
      { prompt: 'Half of 8?', options: ['4', '2'], answer: 0 },
    ],
  });
});

test('parseQuiz: clear errors', () => {
  assert.match((parseQuiz('Q: a\n- x\n- y') as { error: string }).error, /exactly one right option/);
  assert.match((parseQuiz('Q: a\n* x\n* y') as { error: string }).error, /exactly one right option/);
  assert.match((parseQuiz('Q: a\n* x') as { error: string }).error, /at least 2 options/);
  assert.match((parseQuiz('- x\n* y') as { error: string }).error, /Start with a question/);
  assert.match((parseQuiz('hello') as { error: string }).error, /Can’t read/);
  assert.match((parseQuiz('') as { error: string }).error, /at least one/);
});

test('score: counts matching answers only', () => {
  const qs = [{ prompt: 'a', options: ['x', 'y'], answer: 1 }, { prompt: 'b', options: ['x', 'y'], answer: 0 }];
  assert.equal(score(qs, [1, 0]), 2);
  assert.equal(score(qs, [1]), 1);
  assert.equal(score(qs, [0, 5]), 0);
});

test('questionText: reads back as the same question', () => {
  const q = { prompt: '1/2 + 1/4?', options: ['1/4', '3/4', '2/6'], answer: 1 };
  assert.deepEqual(parseQuiz(questionText(q)), { questions: [q] });
});

test('rightShare: % right per question', () => {
  const qs = [{ prompt: 'a', options: ['x', 'y'], answer: 0 }, { prompt: 'b', options: ['x', 'y'], answer: 1 }];
  assert.deepEqual(rightShare(qs, [{ answers: [0, 0] }, { answers: [0, 1] }]), [100, 50]);
  assert.deepEqual(rightShare(qs, []), [null, null]);
});
