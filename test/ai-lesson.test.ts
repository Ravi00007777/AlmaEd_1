import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clip, toLesson } from '../src/lib/ai-lesson';

const reply = {
  off_topic: false,
  subject: 'Physics',
  title: 'Ohm’s law',
  steps: [
    { who: 'mentor', text: 'A 2 Ω resistor has 6 V across it. What current flows?', board: 'V = I × R', aha: false },
    { who: 'student', text: 'Do I divide?', board: '', aha: false },
    { who: 'mentor', text: 'Yes: I = V ÷ R.', board: 'I = 6 ÷ 2', aha: false },
    { who: 'student', text: '3 amperes!', board: 'I = 3 A', aha: true },
    { who: 'mentor', text: 'Exactly right.', board: '', aha: false },
  ],
};

test('a good reply becomes a playable lesson; empty board lines are dropped', () => {
  const l = toLesson(reply, 'ohm law')!;
  assert.equal(l.subject, 'Physics');
  assert.equal(l.steps.length, 5);
  assert.equal(l.steps[1]!.board, undefined);
  assert.equal(l.steps[3]!.aha, true);
});

test('off-topic, malformed or too-short replies are refused', () => {
  assert.equal(toLesson({ ...reply, off_topic: true, steps: [] }, 'x'), null);
  assert.equal(toLesson({ ...reply, steps: reply.steps.slice(0, 2) }, 'x'), null);
  assert.equal(toLesson({ nonsense: true }, 'x'), null);
  assert.equal(toLesson({ ...reply, steps: [{ ...reply.steps[0], who: 'teacher' }] }, 'x'), null);
});

test('long captions and board lines are trimmed', () => {
  const long = { ...reply, steps: reply.steps.map((s) => ({ ...s, text: 'x'.repeat(500), board: 'y'.repeat(99) })) };
  const l = toLesson(long, 'q')!;
  assert.ok(l.steps[0]!.text.length <= 140);
  assert.ok(l.steps[0]!.board!.length <= 34);
});

test('long whiteboard lines are cut at a word, never mid-word', () => {
  assert.equal(clip('Direction changes → Velocity changes', 34), 'Direction changes → Velocity…');
  assert.equal(clip('F = m × a', 34), 'F = m × a');
  assert.equal(clip('x'.repeat(50), 10), 'xxxxxxxxx…');
});
