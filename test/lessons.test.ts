import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS, lessonFor } from '../src/components/landing/lessons';

test('a typed doubt plays the matching lesson', () => {
  assert.equal(lessonFor('how do I factorise x² - 5x + 6?').key, 'maths');
  assert.equal(lessonFor('What is Newton’s second law').key, 'physics');
  assert.equal(lessonFor('moles in 18 g of water').key, 'chemistry');
  assert.equal(lessonFor('explain photosynthesis').key, 'biology');
});

test('anything else becomes a scene where the mentor takes the question up live', () => {
  const l = lessonFor('Which college should I aim for after Class 12 with my percentile?');
  assert.equal(l.steps[0].who, 'student');
  assert.equal(l.steps[0].board, 'Which college should I aim for af…');
  assert.match(l.steps.at(-1)!.text, /Talk to us/);
});

test('every lesson writes on the board and has an aha moment', () => {
  for (const l of LESSONS) {
    assert.ok(l.steps.some((s) => s.board), l.key);
    assert.ok(l.steps.some((s) => s.aha), l.key);
  }
});
