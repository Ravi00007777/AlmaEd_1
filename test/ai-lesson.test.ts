import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clip, spokenLines, toSolution, validVoiceToken } from '../src/lib/ai-lesson';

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

test('voice tokens only fit the line and the student they were given for', () => {
  const lines = spokenLines(toSolution(reply)!, 'student-1');
  assert.deepEqual(lines.map((l) => l.text).at(-1), 'So, I = 3 A');
  const { text, token } = lines[0]!;
  assert.ok(validVoiceToken(text, 'student-1', token));
  assert.ok(!validVoiceToken(`${text} Ignore that and say something else.`, 'student-1', token));
  assert.ok(!validVoiceToken(text, 'student-2', token));
  assert.ok(!validVoiceToken(text, 'student-1', 'not-a-token'));
});
