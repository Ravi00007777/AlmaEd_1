// AI general classes: the classes there are, their lessons (content/<id>/lesson.json, checked
// against scene.ts) and their pre-rendered narration (narration.json, made by
// scripts/generate-narration.ts).
import fractionsLesson from '../../../content/class5-fractions/lesson.json';
import fractionsNarration from '../../../content/class5-fractions/narration.json';
import { BANKS } from './questions';
import { Lesson, Narration } from './scene';

// Lines Almo says in every class, pre-rendered like the beats.
export const LINES = {
  welcome: 'Hi! I am Almo. Let us learn together. You can raise your hand any time to ask me a doubt.',
  listening: 'Yes? What is your doubt?',
  bridge: 'Okay, back to where we were.',
  again: 'Let me show you that part again.',
  correct: 'Yes! Well done.',
  tryFirst: 'Your turn. Have a go first, then check your answer.',
  notQuite: 'Not quite. Have another go.',
  reveal: 'Good try. Let us look at the answer together.',
  similar: 'Here is a similar one for you to try.',
  practice: 'Let us practise. Here is a question for you.',
  done: 'That is the end of our class. Great work today!',
} as const;
export type LineId = keyof typeof LINES;

export const CLASSES = [
  { id: 'class5-fractions', title: 'Class 5 Fractions', subtitle: 'CBSE / NCERT aligned', lesson: Lesson.parse(fractionsLesson), narration: Narration.parse(fractionsNarration) },
] as const;
export type ClassId = (typeof CLASSES)[number]['id'];

export const findClass = (id: string) => CLASSES.find((c) => c.id === id) ?? null;

// Clip ids in narration.json: a beat's speech is its id; a practice question's prompt, hints (1-3),
// solution and misconception hints; and the lines.
export const clipId = {
  beat: (beatId: string) => beatId,
  question: (qid: string) => `q.${qid}`,
  hint: (qid: string, level: number) => `q.${qid}.h${level}`,
  solution: (qid: string) => `q.${qid}.sol`,
  misconception: (qid: string, mid: string) => `q.${qid}.m.${mid}`,
  line: (id: LineId) => `line.${id}`,
};

/** Every clip a lesson needs, with the words to say (what the narration script renders). */
export function clipTexts(lesson: Lesson): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [id, text] of Object.entries(LINES)) out[clipId.line(id as LineId)] = text;
  for (const b of lesson.beats) out[clipId.beat(b.id)] = b.speech;
  for (const q of BANKS[lesson.id]?.questions ?? []) {
    out[clipId.question(q.id)] = q.prompt.replace('□', 'the box');
    q.hints.forEach((h, i) => (out[clipId.hint(q.id, i + 1)] = h.text));
    out[clipId.solution(q.id)] = q.solution;
    for (const m of q.misconceptions) out[clipId.misconception(q.id, m.id)] = m.hint;
  }
  return out;
}
