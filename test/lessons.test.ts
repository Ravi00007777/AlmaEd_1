import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import almo from '../src/components/landing/almo-clips.json';
import teacher from '../src/components/landing/teacher-clips.json';
import { CLASS_LINES, LOCAL_LINES } from '../src/lib/class-lines';
import { CLASS_PRAISE, CLASS_VOICE, DOUBT_CLASS, FRACTIONS_CLASS, LESSONS, OPENERS, PRAISE, STILL_THINKING, DOUBT_SORRY, THINKING, clipName, pipeVoice, voiceFile } from '../src/components/landing/lessons';

// The home page lessons and the student AI class's NCERT lesson.
const ALL = [...LESSONS, FRACTIONS_CLASS];

test('every lesson writes on the board and has an aha moment', () => {
  for (const l of ALL) {
    assert.ok(l.steps.some((s) => s.board), l.key);
    assert.ok(l.steps.some((s) => s.aha), l.key);
  }
});

test('every line has its own voice file, named after its speaker and words', () => {
  const files = [
    ...ALL.flatMap((l) => l.steps.flatMap((s) => [voiceFile(s, l.clips), ...(s.quiz ? [voiceFile({ who: 'mentor', text: s.quiz.hint }, l.clips)] : [])])),
    ...PRAISE.map((text) => voiceFile({ who: 'mentor', text })),
    ...[...CLASS_PRAISE, ...OPENERS, THINKING, STILL_THINKING, ...Object.values(DOUBT_SORRY)].map((text) => voiceFile({ who: 'mentor', text }, CLASS_VOICE)),
    ...DOUBT_CLASS.steps.map((s) => voiceFile(s, DOUBT_CLASS.clips)),
  ];
  assert.equal(new Set(files).size, files.length);
  for (const f of files) assert.match(f, /^\/voice\/((kristin|priyamvada|teacher|almo)\/)?[0-9a-f]{8}\.m4a$/);
  // The AI class's clips are in their own voice's folder.
  assert.equal(voiceFile({ who: 'mentor', text: 'Hi' }, CLASS_VOICE), voiceFile({ who: 'mentor', text: 'Hi' }).replace('/voice/', '/voice/kristin/'));
  // Same words, same file; changed words or speaker, a new file (so an old clip never plays).
  assert.equal(voiceFile({ who: 'mentor', text: 'Hi' }), voiceFile({ who: 'mentor', text: 'Hi' }));
  assert.notEqual(voiceFile({ who: 'mentor', text: 'Hi' }), voiceFile({ who: 'mentor', text: 'Hi!' }));
  assert.notEqual(voiceFile({ who: 'mentor', text: 'Hi' }), voiceFile({ who: 'student', text: 'Hi' }));
});

test('whiteboard lines fit the board', () => {
  for (const l of ALL) for (const s of l.steps) if (s.board) assert.ok(s.board.length <= 30, s.board);
});

test('quizzes are the teacher’s, with one right answer among distinct options', () => {
  for (const l of ALL)
    for (const s of l.steps) {
      if (!s.quiz) continue;
      assert.equal(s.who, 'mentor', s.text);
      assert.equal(new Set(s.quiz.options).size, s.quiz.options.length, s.text);
      assert.ok(s.quiz.answer >= 0 && s.quiz.answer < s.quiz.options.length, s.text);
      assert.ok(s.quiz.hint, s.text);
    }
});

test('pictures are drawable', () => {
  for (const l of ALL)
    for (const s of l.steps)
      for (const p of s.pics ?? []) {
        assert.ok(p.parts >= 1 && p.parts <= 12 && p.shaded >= 0, s.text);
        if (p.sweets) assert.ok(p.sweets % p.parts === 0 && p.shaded <= p.parts, s.text);
        else assert.ok(p.shaded <= p.parts * 3, s.text); // up to 3 wholes (five halves of a paratha)
      }
});

test('in the AI class lesson only the teacher speaks: the student in the call is the real student', () => {
  assert.ok(FRACTIONS_CLASS.steps.every((s) => s.who === 'mentor'));
  assert.ok(FRACTIONS_CLASS.steps.filter((s) => s.quiz).length >= 5);
});

test('the lesson plan covers the lesson in order, one part after another', () => {
  const plan = FRACTIONS_CLASS.plan!;
  assert.ok(plan.length >= 6);
  assert.equal(plan[0]!.from, 0);
  for (let i = 1; i < plan.length; i++) assert.ok(plan[i]!.from > plan[i - 1]!.from, plan[i]!.title);
  assert.ok(plan.at(-1)!.from < FRACTIONS_CLASS.steps.length);
});

test('every class line has its Piper backup, and every teacher-voice clip listed exists', () => {
  for (const s of [...CLASS_LINES, ...LOCAL_LINES.map((l) => l.step)]) assert.ok(existsSync(`public/voice/${pipeVoice(s.text)}/${clipName(s)}.m4a`), `no ${pipeVoice(s.text)} clip: ${s.text}`);
  for (const name of teacher) assert.ok(existsSync(`public/voice/teacher/${name}.m4a`), `listed but missing: ${name}`);
  for (const name of almo) assert.ok(existsSync(`public/voice/almo/${name}.m4a`), `listed but missing: ${name}`);
});

test('class notes: a page per lesson part, with the board working and its quizzes', async () => {
  const { FRACTIONS_CLASS, notebookPages } = await import('../src/components/landing/lessons');
  const pages = notebookPages(FRACTIONS_CLASS);
  assert.equal(pages.length, FRACTIONS_CLASS.plan!.length);
  assert.equal(pages[0]!.title, 'Parts of the same whole');
  assert.ok(pages[0]!.board.includes('1 of 4 equal parts = 1/4'));
  assert.ok(pages.every((p) => p.board.every((b) => !b.startsWith('Quiz'))));
  assert.equal(pages.reduce((n, p) => n + p.tries.length, 0), FRACTIONS_CLASS.steps.filter((s) => s.quiz).length);
});
