// AI general classes: how well a child knows each concept (a lite Bayesian knowledge tracing), and
// what to practise next. Pure functions, so they are tested on their own.
import type { Concept, Question } from './questions';

export const BKT = { init: 0.2, learn: 0.15, slip: 0.1, guess: 0.2 };
export const MASTERED = 0.85;
export const SECURE = 0.6; // enough to build on

// How much a right answer counts after each hint level: unaided is full evidence, a picture or a
// worked step much less; after the solution (level 4) it is a wrong answer.
const HINT_WEIGHT = [1, 0.6, 0.4, 0.25, 0];

/** The new estimate after one finished question: right (after `hintLevel` hints) or not. */
export function updateMastery(p: number, correct: boolean, hintLevel: number): number {
  const right = correct && hintLevel < 4;
  const posterior = right ? (p * (1 - BKT.slip)) / (p * (1 - BKT.slip) + (1 - p) * BKT.guess) : (p * BKT.slip) / (p * BKT.slip + (1 - p) * (1 - BKT.guess));
  const w = right ? HINT_WEIGHT[Math.min(hintLevel, 4)]! : 1;
  const seen = p + w * (posterior - p);
  return Math.min(0.99, Math.max(0.01, seen + (1 - seen) * BKT.learn * (right ? 1 : 0.5)));
}

/** A challenge the child can just about do. */
export const difficultyFor = (p: number): 1 | 2 | 3 => (p < 0.4 ? 1 : p < 0.7 ? 2 : 3);

/** Hint fading: as mastery rises, the Hint button waits longer before it is offered. */
export const hintDelayMs = (p: number) => (p < 0.3 ? 0 : p < 0.6 ? 4000 : p < MASTERED ? 8000 : 15000);

export type NextStep = { conceptId: string; difficulty: 1 | 2 | 3; remedialBeat: string | null };

/**
 * The next thing to practise: after a struggle (`struggledOn`), a weak prerequisite of that concept
 * first (its remedial beat, then an easy question); otherwise the weakest concept not yet mastered
 * whose prerequisites are secure. When everything is mastered, the weakest one for review.
 */
export function nextStep(concepts: Concept[], mastery: Record<string, number>, struggledOn?: string): NextStep {
  const p = (id: string) => mastery[id] ?? BKT.init;
  if (struggledOn) {
    const weak = concepts
      .find((c) => c.id === struggledOn)
      ?.prerequisites.filter((id) => p(id) < SECURE)
      .sort((a, b) => p(a) - p(b))[0];
    const c = weak && concepts.find((x) => x.id === weak);
    if (c) return { conceptId: c.id, difficulty: 1, remedialBeat: c.remedialBeat };
  }
  const ready = concepts.filter((c) => p(c.id) < MASTERED && c.prerequisites.every((id) => p(id) >= SECURE));
  const pick = [...(ready.length ? ready : concepts)].sort((a, b) => p(a.id) - p(b.id))[0]!;
  return { conceptId: pick.id, difficulty: ready.length ? difficultyFor(p(pick.id)) : 3, remedialBeat: null };
}

/** A question of the concept at (or nearest to) that difficulty, not one done recently. */
export function pickQuestion(bank: Question[], conceptId: string, difficulty: number, recent: string[]): Question | null {
  const ofConcept = bank.filter((q) => q.conceptId === conceptId);
  const fresh = ofConcept.filter((q) => !recent.includes(q.id));
  const pool = fresh.length ? fresh : ofConcept;
  return [...pool].sort((a, b) => Math.abs(a.difficulty - difficulty) - Math.abs(b.difficulty - difficulty))[0] ?? null;
}
