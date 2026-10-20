import { test } from 'node:test';
import assert from 'node:assert/strict';
import stored from '../src/lib/fraction-doubts.json';
import { storedAnswer } from '../src/lib/fraction-doubts';
import { existsSync } from 'node:fs';
import { toSolution } from '../src/lib/ai-lesson';
import { discussion, type Solution } from '../src/lib/doubt-discussion';
import { CLASS_PRAISE, CLASS_VOICE, DOUBT_CLASS, FRACTIONS_CLASS, OPENERS, STILL_THINKING, DOUBT_SORRY, THINKING, voiceFile } from '../src/components/landing/lessons';

const title = (q: string) => storedAnswer(q)?.answer.slice(0, 40) ?? null;

test('common doubts, asked in different ways, get their ready answer', () => {
  const same = (q: string, like: string) => assert.equal(storedAnswer(q), storedAnswer(like), q);
  for (const q of ['what is fraction', 'Can you explain what is fraction?', 'what are fractions', 'Fraction meaning?']) same(q, 'What is a fraction?');
  same('how to simplify a fraction', 'What is the simplest form of a fraction and how do I simplify?');
  same('how do we divide fractions', 'How do I divide fractions?');
  same('convert improper fraction into mixed fraction', 'How do I change an improper fraction into a mixed fraction?');
  same('What is the numerator?', 'what is numerator');
  assert.notEqual(storedAnswer('what is the numerator'), storedAnswer('what is the denominator'));
  assert.ok(storedAnswer('what is fraction'));
});

test('sums with numbers and unrelated questions go to Gemini', () => {
  assert.equal(title('How do I add 1/3 and 1/4?'), null);
  assert.equal(title('what is 3/4 of 12'), null);
  assert.equal(title('what is photosynthesis'), null);
  assert.equal(title('why is the sky blue'), null);
  assert.equal(title('what is a fraction of a cake called when cut by a knife in a strange way'), null);
  // A ready question on a nearby topic isn't used: "subtract" isn't in "what is a mixed fraction".
  assert.equal(title('how to subtract mixed fractions'), null);
});

test('every ready answer is a usable discussion: pictures, quiz, board lines all valid', () => {
  for (const { asks, solution } of stored as { asks: string[]; solution: unknown }[]) {
    const s = toSolution({ off_topic: false, ...(solution as object) });
    assert.ok(s, asks[0]);
    const raw = solution as { steps: unknown[]; quiz?: unknown };
    assert.equal(s.steps.length, raw.steps.length, `${asks[0]}: a step was dropped`);
    assert.ok(s.quiz, `${asks[0]}: quiz`);
    for (const step of raw.steps as { board: string; pics?: unknown[] }[]) {
      assert.ok(step.board.length <= 30, step.board);
      assert.equal((s.steps.find((x) => x.board === step.board)?.pics ?? []).length, (step.pics ?? []).length, `${asks[0]}: a picture was dropped`);
    }
  }
});

test('the AI class lesson, its hints and praise, the doubt class and every ready answer line have a clip in the teacher’s voice (scripts/piper-voices.ts)', () => {
  const lines = [
    ...FRACTIONS_CLASS.steps,
    ...FRACTIONS_CLASS.steps.flatMap((s) => (s.quiz ? [{ who: 'mentor' as const, text: s.quiz.hint }] : [])),
    ...[...CLASS_PRAISE, ...OPENERS, THINKING, STILL_THINKING, ...Object.values(DOUBT_SORRY)].map((text) => ({ who: 'mentor' as const, text })),
    ...DOUBT_CLASS.steps,
    ...(stored as { solution: Solution }[]).flatMap(({ solution }) => [...discussion(solution), ...(solution.quiz ? [{ who: 'mentor' as const, text: solution.quiz.hint }] : [])]),
  ];
  for (const s of lines) if (s.who === 'mentor') assert.ok(existsSync(`public${voiceFile(s, CLASS_VOICE)}`), `no clip: ${s.text}`);
});

test('ready answers: only the teacher speaks (the student in the call is the real student)', () => {
  for (const { asks, solution } of stored as { asks: string[]; solution: Solution }[]) assert.ok(solution.steps.every((s) => s.who === 'mentor'), asks[0]);
});
