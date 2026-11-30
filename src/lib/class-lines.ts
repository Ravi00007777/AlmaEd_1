// Every fixed line the student AI class's teacher says, for recording its voice (scripts/piper-voices.ts,
// scripts/teacher-voices.ts): the NCERT Fractions lesson and its quiz hints, the praise, the
// opener and "let me work it out" lines, the sorry lines, the doubt class's greetings and the ready
// fraction answers, Almo's fraction games, Almo's Big Day and the story videos. The student's lines (the question shown in the call) aren't said.
import stored from './fraction-doubts.json';
import { discussion, type Solution } from './doubt-discussion';
import { gameLines } from './fraction-games';
import { bigDayLines } from './big-day';
import { STORY_VIDEOS } from './story-videos';
import { CLASS_PRAISE, DOUBT_CLASS, DOUBT_SORRY, FRACTIONS_CLASS, OPENERS, STILL_THINKING, THINKING, type Step } from '@/components/landing/lessons';

const mentor = (text: string): Step => ({ who: 'mentor', text });
const hints = (steps: Step[]) => steps.flatMap((s) => (s.quiz ? [mentor(s.quiz.hint)] : []));

export const CLASS_LINES: Step[] = [
  ...FRACTIONS_CLASS.steps,
  ...hints(FRACTIONS_CLASS.steps),
  ...CLASS_PRAISE.map(mentor),
  ...OPENERS.map(mentor),
  mentor(THINKING),
  mentor(STILL_THINKING),
  ...Object.values(DOUBT_SORRY).map(mentor),
  ...DOUBT_CLASS.steps,
  ...gameLines().map(mentor),
  ...bigDayLines().map(mentor),
  ...STORY_VIDEOS.flatMap((v) => v.lines).map(mentor),
  ...(stored as { solution: Solution }[]).flatMap(({ solution }) => [...discussion(solution), ...(solution.quiz ? [mentor(solution.quiz.hint)] : [])]),
].filter((s) => s.who === 'mentor');

// The same class in Hindi and Hinglish (src/components/landing/lessons-i18n.ts): recorded in the
// teacher's Gemini voice, each with its language for the style; their Piper backup is Hindi "priyamvada"
// for Hindi and "kristin" for Hinglish (scripts/piper-voices.ts).
import { classTalk, fractionsClass } from '@/components/landing/lessons-i18n';
import { gameLinesIn } from './fraction-games';

export const LOCAL_LINES: { step: Step; lang: 'hi' | 'hinglish' }[] = (['hi', 'hinglish'] as const).flatMap((lang) => {
  const t = classTalk(lang);
  const lesson = fractionsClass(lang).steps;
  return [
    ...[...t.openers, t.thinking, t.still, ...t.praise, ...Object.values(t.sorry)].map(mentor),
    ...t.doubt.steps,
    ...lesson,
    ...hints(lesson),
    ...gameLinesIn(lang).map(mentor),
  ]
    .filter((s) => s.who === 'mentor')
    .map((step) => ({ step, lang }));
});
