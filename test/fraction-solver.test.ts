import { test } from 'node:test';
import assert from 'node:assert/strict';
import stored from '../src/lib/fraction-doubts.json';
import { checkMaths, normalise, solveFraction } from '../src/lib/fraction-solver';
import { discussion, type Solution } from '../src/lib/doubt-discussion';
import { FRACTIONS_CLASS, LESSONS } from '../src/components/landing/lessons';

const answer = (q: string) => solveFraction(q)?.answer ?? null;

test('fraction sums are worked out exactly, however they are asked', () => {
  assert.equal(answer('How do I add 1/3 and 1/4?'), '1/3 + 1/4 = 7/12');
  assert.equal(answer('add one third and one fourth'), '1/3 + 1/4 = 7/12');
  assert.equal(answer('3 by 4 plus 1 by 8'), '3/4 + 1/8 = 7/8');
  assert.equal(answer('what is 7/8 + 3/8'), '7/8 + 3/8 = 1 1/4');
  assert.equal(answer('two and a half plus one fourth'), '2 1/2 + 1/4 = 2 3/4');
  assert.equal(answer('what is 3/4 minus 1/2'), '3/4 − 1/2 = 1/4');
  assert.equal(answer('which is bigger 3/5 or 4/7'), '3/5 > 4/7');
  assert.equal(answer('compare 4/6 and 4/5'), '4/5 > 4/6');
  assert.equal(answer('is 7/8 bigger than 8/6'), '8/6 > 7/8');
  assert.equal(answer('compare 2/4 and 1/2'), '2/4 = 1/2');
  assert.equal(answer('simplify 6/8'), '6/8 in simplest form is 3/4');
  assert.equal(answer('what is 3/4 of 12'), '3/4 of 12 = 9');
  assert.equal(answer('what is 1/3 of 10'), '1/3 of 10 = 3 1/3');
  assert.equal(answer('how many 1/6 make 1/3'), '2 pieces of 1/6 make 1/3');
  assert.equal(answer('2/3 times 3/4'), '2/3 × 3/4 = 1/2');
  assert.equal(answer('1/2 divided by 1/4'), '1/2 ÷ 1/4 = 2');
  assert.equal(answer('convert 7/4 into mixed fraction'), '7/4 = 1 3/4');
  assert.equal(answer('change 2 1/2 into improper fraction'), '2 1/2 = 5/2');
  assert.equal(answer('what is 5/8 as decimal'), '5/8 = 0.625');
  assert.equal(normalise('three fourths by two'), '3/4 by 2'); // a fraction isn't read again as a top
});

test('questions that are not a sum are left to the ready answers or the AI', () => {
  for (const q of ['what is a fraction', 'why must the parts be equal', 'what is a numerator', 'explain equivalent fractions please', '1/4 minus 3/4']) assert.equal(solveFraction(q), null, q);
});

test('every worked answer checks out, and its quiz has one right, distinct option', () => {
  for (const q of ['add 1/3 and 1/4', 'what is 5/6 minus 1/4', 'which is bigger 5/8 or 3/6', 'simplify 12/16', 'what is 2/3 of 9', 'how many 1/8 make 1/2', 'what is 9/4 as a mixed fraction', 'add 5/6 and 2/3', '3/5 times 5/6']) {
    const s = solveFraction(q)!;
    assert.ok(s, q);
    const text = discussion(s).map((l) => `${l.text} ${l.board ?? ''}`).join(' | ');
    assert.ok(checkMaths(text), `${q}: ${text}`);
    assert.ok(s.quiz && new Set(s.quiz.options).size === 3 && s.quiz.answer >= 0 && s.quiz.answer < 3, q);
    for (const st of s.steps) assert.ok(st.who === 'mentor' && st.board.length <= 30, st.board);
  }
});

test('checkMaths catches a wrong sum and accepts right ones', () => {
  for (const t of ['1/2 + 1/3 = 2/5', '3/4 = 6/9', '2/5 > 1/2', '7 ÷ 4 = 1 R 2', '1/4 + 2/4 = 3/8', 'So 3/4 of 12 = 8']) assert.equal(checkMaths(t), false, t);
  for (const t of ['1/2 + 1/3 = 5/6', '(1×4)/(3×4) = 4/12', '1/3 = 2/6 = 3/9 = 4/12', '7/8 < 1 < 8/6', '3 + 3/4 = 3 3/4', 'LCM(2, 3) = 6', '2 1/2 = 5/2', '7 ÷ 4 = 1 R 3', '5 jumps of 1/2 = 2 1/2', '3/4 of 12 = 9'])
    assert.equal(checkMaths(t), true, t);
});

test('the class’s own lessons and ready answers pass the check', () => {
  for (const l of [...LESSONS, FRACTIONS_CLASS]) for (const s of l.steps) assert.ok(checkMaths(`${s.text} | ${s.board ?? ''}`), `${l.key}: ${s.text} [${s.board}]`);
  for (const { asks, solution } of stored as { asks: string[]; solution: Solution }[])
    for (const s of solution.steps) assert.ok(checkMaths(`${s.say} | ${s.board}`), `${asks[0]}: ${s.say} [${s.board}]`);
});

test('"subtract a from b" and "take a away from b" are b minus a', () => {
  assert.equal(solveFraction('subtract 1/4 from 5/6')!.answer, '5/6 − 1/4 = 7/12');
  assert.equal(solveFraction('take 1/4 away from 3/4')!.answer, '3/4 − 1/4 = 1/2');
});

test('"what is 1/4" is answered in code at once: what the top and bottom numbers mean', async () => {
  const { solveFraction, checkMaths } = await import('../src/lib/fraction-solver');
  for (const q of ['what is 1/4', 'What is 3/5?', 'what does 2/3 mean', 'explain 5/4']) {
    const s = solveFraction(q);
    assert.ok(s, q);
    assert.ok(s.steps.every((x) => checkMaths(`${x.say} ${x.board}`)), q);
    assert.ok(s.quiz, q);
  }
  assert.match(solveFraction('what is 1/4')!.steps[0]!.say, /cut into 4 equal parts, and we take 1/);
  assert.match(solveFraction('explain 5/4')!.steps.at(-1)!.say, /more than one whole/);
  // Sums are still sums.
  assert.equal(solveFraction('what is 1/4 + 1/4')!.title === 'What 1/4 means', false);
});
