// AI general classes: the practice question bank and concept graph of each class
// (content/<id>/questions.json, concepts.json), and how a child's answer is marked. Marking is exact
// fraction arithmetic (fraction-solver.ts), never the LLM: an answer is right when it is the answer's
// form (or a listed accepted form), or any equal value when the question accepts "equivalent".
// A wrong answer is matched to the misconception it shows, for a hint aimed at it.
import { z } from 'zod';
import fractionsConcepts from '../../../content/class5-fractions/concepts.json';
import fractionsQuestions from '../../../content/class5-fractions/questions.json';
import { valueOf } from '../fraction-solver';
import { SceneCommand } from './scene';

const Answer = z.string().regex(/^\d{1,3}( \d{1,2}\/\d{1,2}|\/\d{1,2})?$/); // "3", "3/4", "1 3/4"

export const Question = z.object({
  id: z.string(),
  conceptId: z.string(),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  prompt: z.string().max(160),
  answer: Answer,
  // Other forms marked right; "equivalent" accepts any equal value.
  acceptedForms: z.array(z.union([Answer, z.literal('equivalent')])),
  // Levels 1-3 of the hint ladder: a nudge, a picture, a worked first step.
  hints: z.tuple([
    z.object({ text: z.string() }),
    z.object({ text: z.string(), scene: z.array(SceneCommand).min(1) }),
    z.object({ text: z.string() }),
  ]),
  solution: z.string(),
  misconceptions: z.array(z.object({ id: z.string(), answers: z.array(Answer).min(1), hint: z.string() })),
  reviewStatus: z.enum(['draft', 'approved']),
});
export type Question = z.infer<typeof Question>;

export const Concept = z.object({ id: z.string(), title: z.string(), prerequisites: z.array(z.string()), remedialBeat: z.string() });
export type Concept = z.infer<typeof Concept>;

export const BANKS: Record<string, { concepts: Concept[]; questions: Question[] }> = {
  'class5-fractions': {
    concepts: z.object({ concepts: z.array(Concept) }).parse(fractionsConcepts).concepts,
    questions: z.object({ questions: z.array(Question) }).parse(fractionsQuestions).questions,
  },
};

export const findQuestion = (lessonId: string, id: string) => BANKS[lessonId]?.questions.find((q) => q.id === id) ?? null;

/** An answer as typed ("3/4", "1 3/4", "5"), tidied; null if it isn't a number or fraction. */
export function readAnswer(raw: string): string | null {
  const t = raw.trim().replace(/\s+/g, ' ').replace(/\s*\/\s*/g, '/');
  return /^\d{1,3}( \d{1,3}\/\d{1,3}|\/\d{1,3})?$/.test(t) && !/\/0+$/.test(t) ? t : null;
}

const same = (a: string, b: string) => {
  const x = valueOf(a);
  const y = valueOf(b);
  return !!x && !!y && x.n * y.d === y.n * x.d;
};

export function isCorrect(q: Question, raw: string): boolean {
  const a = readAnswer(raw);
  if (!a) return false;
  if (a === q.answer || q.acceptedForms.includes(a)) return true;
  return q.acceptedForms.includes('equivalent') && same(a, q.answer);
}

/** The misconception a wrong answer shows (the same form first, else the same value), or null. */
export function misconception(q: Question, raw: string) {
  const a = readAnswer(raw);
  if (!a || isCorrect(q, raw)) return null;
  return q.misconceptions.find((m) => m.answers.includes(a)) ?? q.misconceptions.find((m) => m.answers.some((x) => same(x, a))) ?? null;
}

/**
 * True when a text gives the answer away: it says the answer's value (in digits or words). When the
 * question itself names it ("Which is smaller: 1/3 or 1/8?"), only saying it together with a verdict
 * ("1/8 is smaller", "the answer is 1/8") gives it away.
 */
export function revealsAnswer(q: Question, text: string, asSymbols: (t: string) => string): boolean {
  const target = valueOf(q.answer)!;
  // A question that wants one form ("the simplest form of 6/8") is given away only by that form.
  const exact = !q.acceptedForms.includes('equivalent');
  const says = (t: string) =>
    (asSymbols(t).match(/\d+ \d+\/\d+|\d+\/\d+|\d+/g) ?? []).some((x) => {
      if (exact) return x === q.answer || q.acceptedForms.includes(x);
      const v = valueOf(x);
      return !!v && v.n * target.d === target.n * v.d;
    });
  if (!says(text)) return false;
  return !says(q.prompt) || /\b(answer|bigger|biggest|smaller|smallest|more|less|greater|wins?|correct|right)\b|[<>]/i.test(asSymbols(text));
}
