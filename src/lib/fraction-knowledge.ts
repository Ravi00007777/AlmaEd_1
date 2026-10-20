// What the AI teacher may draw on for a fraction doubt (retrieval, "RAG"): the class's own NCERT lesson,
// part by part, and the hand-checked ready answers. The few pieces that share the most words with the
// doubt go into Gemini's prompt, so its answer uses the same facts, words and examples as the class.
import stored from './fraction-doubts.json';
import { FRACTIONS_CLASS } from '@/components/landing/lessons';
import type { Solution } from './doubt-discussion';
import { keywords } from './fraction-doubts';

const steps = FRACTIONS_CLASS.steps;
const plan = FRACTIONS_CLASS.plan ?? [];
const PIECES = [
  ...plan.map((p, i) => {
    const part = steps.slice(p.from, plan[i + 1]?.from ?? steps.length);
    return `NCERT lesson, "${p.title}": ${p.goal} ${part.filter((s) => !s.quiz).map((s) => s.text).join(' ')}`;
  }),
  ...(stored as { asks: string[]; solution: Solution }[]).map(({ asks, solution }) => `Ready answer to "${asks[0]}": ${solution.steps.map((s) => s.say).join(' ')} ${solution.answer}`),
].map((text) => ({ text, words: keywords(text) }));

/** The pieces of the class's material most about the doubt, best first (at most `max`). */
export function reference(question: string, max = 3): string[] {
  const words = keywords(question);
  return PIECES.map((p) => ({ p, score: [...words].filter((w) => p.words.has(w)).length }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map((x) => x.p.text);
}
