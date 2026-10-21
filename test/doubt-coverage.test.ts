// Real Class 5 fraction doubts, the way students type or say them: each must be answered without
// the AI (worked out exactly, or a ready answer), with the right answer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storedAnswer } from '../src/lib/fraction-doubts';
import { checkMaths, solveFraction } from '../src/lib/fraction-solver';

const SUMS: [string, string][] = [
  ['which is bigger 1/2 or 1/3', '1/2 > 1/3'],
  ['is 2/4 same as 1/2', '2/4 = 1/2'],
  ['is 3/6 equal to 1/2', '3/6 = 1/2'],
  ['what is half of 10', '1/2 of 10 = 5'],
  ['ravi ate 2/8 of a pizza and sita ate 3/8 how much did they eat together', '2/8 + 3/8 = 5/8'],
  ['a cake was cut into 8 pieces and i ate 3 what fraction did i eat', '3 out of 8 = 3/8'],
  ['mother had 3/4 litre milk she used 1/4 litre how much is left', '3/4 − 1/4 = 1/2'],
  ['there are 12 sweets i gave 1/3 to my friend how many sweets did i give', '1/3 of 12 = 4'],
  ['what fraction of the day is 6 hours', '6 out of 24 = 1/4'],
  ['arrange 1/2 1/4 1/8 in ascending order', '1/8 < 1/4 < 1/2'],
  ['arrange 1/2 3/4 2/3 in descending order', '3/4 > 2/3 > 1/2'],
  ['which is the smallest 2/3 3/4 5/6', 'The smallest is 2/3'],
  ['subtract 1/3 from 1', '1 − 1/3 = 2/3'],
  ['how many halves in 3', '6 pieces of 1/2 make 3'],
  ['what is 1/2 of 1/2', '1/2 × 1/2 = 1/4'],
  ['multiply 3 by 1/4', '3 × 1/4 = 3/4'],
  ['three by four plus one by four', '3/4 + 1/4 = 1'],
  ['divide 1/2 by 2', '1/2 ÷ 2 = 1/4'],
  ['what is the reciprocal of 3/4', 'The reciprocal of 3/4 is 4/3'],
];
const CONCEPTS: [string, string][] = [
  ['why is it called fraction', 'Why the name fraction'],
  ['can the denominator be zero', 'Zero in a fraction'],
  ['how do i know if a fraction is more than 1', 'Fractions more than 1'],
  ['how to make a fraction with a bigger bottom number', 'Equivalent Fractions'],
  ['what are unlike fractions', 'Like and Unlike Fractions'],
  ['how to divide and then multiply fraction', 'Multiplying and dividing'],
  ['how to add and subtract fractions', 'Adding and subtracting'],
  ['what is the difference between proper and improper fraction', 'Proper and improper'],
  ['what is numerator and denominator', 'Numerator and denominator'],
  ['how to compare and order fractions', 'Ordering Fractions'],
  ['how to divide fractions', 'Dividing Fractions'],
  ['why do we need common denominator', 'Why the same bottom number'],
  ['what is lcm', 'What is LCM'],
  ['can a fraction be negative', 'Negative fractions'],
  ['what is a decimal', 'Fractions and decimals'],
  ['why does flipping work in division', 'Why we flip to divide'],
];

test('sums students ask are worked out exactly, every step checked', () => {
  for (const [q, answer] of SUMS) {
    const s = solveFraction(q);
    assert.equal(s?.answer, answer, q);
    for (const x of s!.steps) assert.ok(checkMaths(`${x.say} | ${x.board}`), `${q}: ${x.say} [${x.board}]`);
    assert.match(s!.steps.map((x) => x.say).join(' '), /^[A-Z0-9]/);
    for (const x of s!.steps) for (const sentence of x.say.split(/(?<=[.!?])\s+/)) assert.match(sentence, /^[A-Z0-9“"]/, `lower-case sentence in ${q}: ${x.say}`);
  }
});

test('concept doubts get the right ready answer, and sums never do', () => {
  for (const [q, title] of CONCEPTS) assert.equal(solveFraction(q) ? 'solved' : storedAnswer(q)?.title, title, q);
});
