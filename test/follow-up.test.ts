import { test } from 'node:test';
import assert from 'node:assert/strict';
import { anotherExample, followUpKind, slower } from '../src/lib/follow-up';
import { solveFraction } from '../src/lib/fraction-solver';

test('follow-ups are told apart from new doubts', () => {
  assert.equal(followUpKind('I didn’t get it. Can you explain it in a simpler way?'), 'again');
  assert.equal(followUpKind('i dont understand'), 'again');
  assert.equal(followUpKind('Can you show me another example?'), 'another');
  assert.equal(followUpKind('give me one more sum'), 'another');
  assert.equal(followUpKind('add 1/2 and 1/3'), null);
  assert.equal(followUpKind('what is a fraction'), null);
});

test('another example: same kind of sum, other numbers, worked out exactly', () => {
  for (const q of ['add 1/3 and 1/4', 'add 2/7 and 3/7', 'subtract 1/4 from 5/6', 'which is bigger 3/5 or 3/8', 'what is 3/4 of 12', 'simplify 6/8', 'convert 7/4 to a mixed number', 'how many 1/6 make 1/3', 'multiply 2/3 by 3/4']) {
    const ex = anotherExample(q)?.solution;
    assert.ok(ex, `no example for ${q}`);
    assert.equal(ex.title, solveFraction(q)!.title, q);
    assert.notEqual(ex.answer, solveFraction(q)!.answer, q);
    assert.match(ex.steps[0]!.say, /another one/);
  }
  // same bottoms stay the same, different stay different
  assert.match(anotherExample('add 2/7 and 3/7')!.solution.steps[1]!.say, /bottoms are the same/);
  assert.match(anotherExample('add 1/3 and 1/4')!.solution.steps[1]!.say, /are different/);
  // and another after that: a different sum again
  const first = anotherExample('add 1/3 and 1/4')!;
  assert.notEqual(anotherExample(first.question)!.solution.answer, first.solution.answer);
  assert.equal(anotherExample('what is a fraction'), null);
});

test('slower: one sentence a step, the board stays with the first', () => {
  const s = slower(solveFraction('add 1/3 and 1/4')!);
  assert.equal(s.steps[0]!.say, 'Let us go slowly, one small step at a time.');
  assert.ok(s.steps.every((x) => (x.say.match(/[.!?]/g) ?? []).length <= 1 || /\d\.\d/.test(x.say)));
  assert.equal(s.steps.filter((x) => x.board).length, solveFraction('add 1/3 and 1/4')!.steps.filter((x) => x.board).length);
});
