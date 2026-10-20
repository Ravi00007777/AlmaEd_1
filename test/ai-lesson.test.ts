import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clip, firstSentenceApart, spokenLines, toSolution, validVoiceToken } from '../src/lib/ai-lesson';
import { discussion } from '../src/lib/doubt-discussion';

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

test('a discussion: only the teacher speaks, drawable pictures only, a usable quiz', () => {
  const s = toSolution({
    ...reply,
    steps: [
      { who: 'mentor', say: 'Cut a pizza into 4 slices.', board: '1/4', pics: [{ shaded: 1, parts: 4 }, { shaded: 3, parts: 40 }] },
      { who: 'student', say: 'So one slice is one fourth?', board: '' },
      { say: 'No speaker given.', board: '' },
    ],
    quiz: { question: 'What is 2/4 in simplest form?', options: ['1/2', '2/8', '4/2'], answer: 0, hint: 'Divide top and bottom by 2.' },
  })!;
  // A student line from the model is the teacher's too: the student in the call is the real student.
  assert.deepEqual(s.steps.map((x) => x.who), ['mentor', 'mentor', 'mentor']);
  assert.deepEqual(s.steps[0]!.pics, [{ shaded: 1, parts: 4 }]);
  assert.equal(s.quiz?.answer, 0);
  // The lines voiced and played: the steps, the answer, then the quiz question.
  const lines = discussion(s);
  assert.deepEqual(lines.map((l) => l.who), ['mentor', 'mentor', 'mentor', 'mentor', 'mentor']);
  assert.equal(lines.at(-1)!.quiz?.options.length, 3);
  assert.deepEqual(spokenLines(s, 'student-1').map((l) => l.text), lines.map((l) => l.text));
  // A bad quiz (answer out of range, repeated options) is dropped, the rest kept.
  assert.equal(toSolution({ ...reply, quiz: { question: 'Q?', options: ['a', 'b'], answer: 5, hint: 'h' } })!.quiz, undefined);
  assert.equal(toSolution({ ...reply, quiz: { question: 'Q?', options: ['a', 'a', 'b'], answer: 0, hint: 'h' } })!.quiz, undefined);
});

test('a voice token is for one speaker', () => {
  const [line] = spokenLines(toSolution({ ...reply, steps: [{ say: 'Why?', board: '' }] })!, 'student-1');
  assert.ok(validVoiceToken(line!.text, 'student-1', line!.token, 'mentor'));
  assert.ok(!validVoiceToken(line!.text, 'student-1', line!.token, 'student'));
});

test('the answer line reads on from "So,"', () => {
  assert.equal(discussion({ ...toSolution(reply)!, answer: 'A fraction is part of a whole.' }).at(-1)!.text, 'So, a fraction is part of a whole.');
  assert.equal(discussion({ ...toSolution(reply)!, answer: 'F = ma' }).at(-1)!.text, 'So, F = ma');
});

test('a live answer speaks its first sentence on its own, the board line stays with it', () => {
  const s = toSolution(reply)!;
  const two = { ...s, steps: [{ ...s.steps[0], say: 'Voltage is current times resistance. So 2 A through 3 ohms is 6 V.' }, ...s.steps.slice(1)] };
  const live = firstSentenceApart(two);
  assert.deepEqual(live.steps.map((x) => [x.say, x.board]), [
    ['Voltage is current times resistance.', 'V = I × R'],
    ['So 2 A through 3 ohms is 6 V.', ''],
    ['So current is voltage divided by resistance.', 'I = 6 ÷ 2'],
  ]);
  assert.equal(firstSentenceApart(s), s); // one sentence: left as it is
  const half = { ...s, steps: [{ ...s.steps[0], say: 'Half is 0.5 of the whole.' }] };
  assert.equal(firstSentenceApart(half), half); // a decimal point is not a sentence end
});
