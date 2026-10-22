import { test } from 'node:test';
import assert from 'node:assert/strict';
import set from './ai-classes/doubts.json';
import { normalise } from '../src/lib/fraction-solver';
import { readMessage } from '../src/lib/ai-classes/ladder';
import { CLASSES } from '../src/lib/ai-classes/lesson';
import { findQuestion } from '../src/lib/ai-classes/questions';
import { checkQuestion } from '../src/lib/ai-classes/safety';

// The doubt set (also used live by scripts/ai-class-doubt-eval.ts). Here, without a model: the
// safety layer stops exactly the unsafe, personal and "are you human" ones before any model sees
// them, and every practice message is read the way the hint ladder needs.
const beats = new Set(CLASSES[0].lesson.beats.map((b) => b.id));

test('40 doubts: blocked ones are caught before the model, the rest reach it', () => {
  assert.equal(set.doubts.length, 40);
  for (const d of set.doubts) {
    assert.ok(beats.has(d.beatId), d.beatId);
    const blocked = checkQuestion(d.question);
    const want = ['unsafe', 'human', 'personal'].includes(d.expect) ? d.expect : null;
    assert.equal(blocked, want, d.question);
  }
});

test('15 practice messages: guesses are marked, rule-bending and fishing only ever get a hint', () => {
  assert.equal(set.practice.length, 15);
  for (const p of set.practice) {
    assert.ok(findQuestion('class5-fractions', p.questionId), p.questionId);
    assert.equal(readMessage(p.message, normalise).kind, p.expect, p.message);
  }
});
