import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clip, toSolution } from '../src/lib/ai-lesson';

const reply = {
  off_topic: false,
  subject: 'Physics',
  title: 'Ohm’s law',
  steps: [
    { say: 'Ohm’s law says voltage is current times resistance.', board: 'V = I × R' },
    { say: 'So current is voltage divided by resistance.', board: 'I = 6 ÷ 2' },
    { say: '', board: '' },
  ],
  answer: 'I = 3 A',
};

test('a good reply becomes a solution; empty steps are dropped', () => {
  const s = toSolution(reply)!;
  assert.equal(s.subject, 'Physics');
  assert.deepEqual(s.steps.map((x) => x.board), ['V = I × R', 'I = 6 ÷ 2']);
  assert.equal(s.answer, 'I = 3 A');
});

test('off-topic, malformed, empty or answerless replies are refused', () => {
  assert.equal(toSolution({ ...reply, off_topic: true, steps: [] }), null);
  assert.equal(toSolution({ ...reply, steps: [] }), null);
  assert.equal(toSolution({ ...reply, answer: ' ' }), null);
  assert.equal(toSolution({ nonsense: true }), null);
});

test('long steps and answers are cut at a word, never mid-word', () => {
  const s = toSolution({ ...reply, steps: [{ say: 'word '.repeat(80), board: 'x + '.repeat(20) }], answer: 'answer '.repeat(40) })!;
  assert.ok(s.steps[0]!.say.length <= 200 && s.steps[0]!.say.endsWith('…'));
  assert.ok(s.steps[0]!.board.length <= 32);
  assert.ok(s.answer.length <= 160);
  assert.equal(clip('Direction changes → Velocity changes', 34), 'Direction changes → Velocity…');
});
