// AI general classes: the classes there are, their lessons (content/<id>/lesson.json, checked
// against scene.ts) and their pre-rendered narration (narration.json, made by
// scripts/generate-narration.ts).
import fractionsLesson from '../../../content/class5-fractions/lesson.json';
import fractionsNarration from '../../../content/class5-fractions/narration.json';
import { Lesson, Narration } from './scene';

// Lines Almo says in every class, pre-rendered like the beats.
export const LINES = {
  welcome: 'Hi! I am Almo. Let us learn together. You can raise your hand any time to ask me a doubt.',
  listening: 'Yes? What is your doubt?',
  bridge: 'Okay, back to where we were.',
  again: 'Let me show you that part again.',
  correct: 'Yes! Well done.',
  reveal: 'Good try. Let us look at the answer together.',
  done: 'That is the end of our class. Great work today!',
} as const;
export type LineId = keyof typeof LINES;

export const CLASSES = [
  { id: 'class5-fractions', title: 'Class 5 Fractions', subtitle: 'CBSE / NCERT aligned', lesson: Lesson.parse(fractionsLesson), narration: Narration.parse(fractionsNarration) },
] as const;
export type ClassId = (typeof CLASSES)[number]['id'];

export const findClass = (id: string) => CLASSES.find((c) => c.id === id) ?? null;

// Clip ids in narration.json: a beat's speech is its id; its check's question and hint, and the lines.
export const clipId = {
  beat: (beatId: string) => beatId,
  check: (beatId: string) => `${beatId}.check`,
  hint: (beatId: string) => `${beatId}.hint`,
  line: (id: LineId) => `line.${id}`,
};

/** Every clip a lesson needs, with the words to say (what the narration script renders). */
export function clipTexts(lesson: Lesson): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [id, text] of Object.entries(LINES)) out[clipId.line(id as LineId)] = text;
  for (const b of lesson.beats) {
    out[clipId.beat(b.id)] = b.speech;
    if (b.check) {
      out[clipId.check(b.id)] = b.check.prompt;
      out[clipId.hint(b.id)] = b.check.hint;
    }
  }
  return out;
}
