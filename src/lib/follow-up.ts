// Follow-ups to the doubt the AI class just answered, worked out in code when they can be (instant,
// exact, no AI quota): "another example" makes a new sum of the same kind and solves it; "I didn't
// get it" goes to the AI for a new explanation, and if it can't answer, the same working is
// replayed slowly, one sentence a step.
import type { Solution, SolutionStep } from './doubt-discussion';
import { normalise, solveFraction } from './fraction-solver';

export type FollowUp = 'another' | 'again';

/** What a follow-up asks for, or null for a new doubt (one with numbers in it is a new doubt). */
export function followUpKind(question: string): FollowUp | null {
  const t = question.toLowerCase().replace(/[’']/g, '');
  if (/\d/.test(t)) return null;
  if (/\b(another|one more|more|different|new)\s+(example|sum|question|one)\b|\bexamples?\b|\bsimilar\b|\bpractice\b/.test(t)) return 'another';
  if (/\b(didnt|dont|do not|did not|not|cant|cannot)\s+(get|understand|clear|follow)|\bconfus|\bagain\b|\bsimpler\b|\beasier\b|\bslow(ly|er)?\b|\bexplain\b|\bwhat\?*$|\bhuh\b/.test(t)) return 'again';
  return null;
}

const DENS = [2, 3, 4, 5, 6, 8, 10, 12];
type F = { n: number; d: number };
const fractions = (t: string): F[] => [...t.matchAll(/(\d+)\/(\d+)/g)].map((m) => ({ n: +m[1]!, d: +m[2]! }));
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
// What makes two sums "the same kind": same or different bottoms and tops, each more or less than 1, can be simplified or not.
const shape = (fs: F[]) =>
  [new Set(fs.map((f) => f.d)).size, new Set(fs.map((f) => f.n)).size, ...fs.map((f) => `${Math.sign(f.n - f.d)}${gcd(f.n, f.d) > 1}`)].join();

/**
 * A new sum like the student's (same operation and kind, other numbers), worked out exactly, with a
 * line saying so, and the sum itself (`question`, so a further follow-up is about it). Null when the
 * earlier doubt wasn't a sum the code can do.
 */
export function anotherExample(earlierQuestion: string): { solution: Solution; question: string } | null {
  const t = normalise(earlierQuestion);
  const fs = fractions(t);
  const original = solveFraction(earlierQuestion);
  if (!fs.length || !original) return null;
  const biggest = (sol: Solution) => Math.max(...(sol.answer.match(/\d+/g) ?? ['0']).map(Number));
  // ponytail: a seeded random search over small fractions (a few hundred tries), checked below.
  // mulberry32, seeded by the sum: another sum for each sum, the same one each time.
  let seed = [...t].reduce((h, c) => Math.imul(h, 31) + c.charCodeAt(0), 7);
  const rand = (n: number) => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) % n;
  };
  for (let k = 0; k < 600; k++) {
    const dens = new Map<number, number>();
    const tops = new Map<number, number>();
    let i = 0;
    const next = t.replace(/(\d+)\/(\d+)|\b(\d+)\b/g, (_, n, d, w) => {
      i++;
      // A whole number ("3/4 of 12"): shared evenly if the student's was.
      if (w) return String(fs[0] && +w % fs[0].d === 0 ? (dens.get(fs[0].d) ?? fs[0].d) * (2 + rand(3)) : 2 + rand(20));
      if (!dens.has(+d)) dens.set(+d, DENS[rand(DENS.length)]!);
      if (!tops.has(+n)) tops.set(+n, 1 + rand(dens.get(+d)! * 2));
      return `${tops.get(+n)}/${dens.get(+d)}`;
    });
    if (next === t || i === 0 || shape(fractions(next)) !== shape(fs)) continue;
    const solved = solveFraction(next);
    // No harder than the student's: the same steps (so no extra simplifying or mixed numbers), small numbers.
    if (!solved || solved.steps.length !== original.steps.length || biggest(solved) > Math.max(12, biggest(original)) || /= 0$/.test(solved.answer)) continue;
    // A whole-number result stays whole (and "how many" pieces a whole count), and it is really another one.
    const kind = (a: string) => `${/\//.test(a.split('=').at(-1)!)}${/^\d+ pieces/.test(a)}`;
    if (kind(solved.answer) !== kind(original.answer) || solved.answer === original.answer) continue;
    const intro: SolutionStep = { who: 'mentor', say: 'Here is another one, just like yours. Try to work it out with me.', board: '' };
    return { solution: { ...solved, steps: [intro, ...solved.steps] }, question: next };
  }
  return null;
}

/** The same working, slowly: one sentence a step (the board and pictures stay with the first). */
export function slower(solution: Solution): Solution {
  const steps = solution.steps.flatMap((s) =>
    (s.say.match(/[^.!?]+[.!?]+/g) ?? [s.say]).map((sentence, i): SolutionStep => (i === 0 ? { ...s, say: sentence.trim() } : { who: s.who, say: sentence.trim(), board: '' })),
  );
  const intro: SolutionStep = { who: 'mentor', say: 'Let us go slowly, one small step at a time.', board: '' };
  return { ...solution, steps: [intro, ...steps] };
}
