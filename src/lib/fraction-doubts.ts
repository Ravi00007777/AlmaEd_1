// Ready answers to the common Fractions (Class 5) doubts, so the AI class answers them at once
// (no Gemini call, no wait, not counted in the student's daily doubts). Each was written by Gemini and
// checked by hand; fraction-doubts.json holds them, with ways a student may ask (`asks`). A doubt
// with a fraction or several numbers in it ("add 1/3 and 2/5") is a sum to work out, never a ready
// answer; a single number is fine ("how do I know a fraction is more than 1").
import stored from './fraction-doubts.json';
import type { Solution } from './doubt-discussion';

const BANK = stored as { asks: string[]; solution: Solution }[];

const FILLER = new Set(
  'a an the is are am was what whats how do does did i we you me my it its this that can could please explain tell about of in on to into and or for with mean means meaning define definition plz pls sir maam teacher actually exactly two some way ways us our should would will so then them get by just'.split(' '),
);

/** The words that carry a question's meaning: lower case, no filler, plurals and -ing cut off. */
export function keywords(text: string): Set<string> {
  return new Set(
    (text.toLowerCase().replace(/[’']/g, '').match(/[a-z]+/g) ?? [])
      .filter((w) => !FILLER.has(w))
      .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
      .map((w) => (w.length > 5 && w.endsWith('ing') ? w.slice(0, -3) : w)),
  );
}

// How alike two questions are, 0 to 1 (Dice: shared words over all words).
function likeness(a: Set<string>, b: Set<string>) {
  if (!a.size || !b.size) return 0;
  let shared = 0;
  for (const w of a) if (b.has(w)) shared++;
  return (2 * shared) / (a.size + b.size);
}

const ASKS = BANK.flatMap((entry) => entry.asks.map((ask) => ({ words: keywords(ask), entry })));
// Every word the ready questions use. A word of the doubt outside it ("sir", "understand") is
// ignored; one inside it but missing from a ready question ("subtract" in "how to subtract mixed
// fractions", against "what is a mixed fraction") means that question is about something else.
const KNOWN = new Set(ASKS.flatMap((a) => [...a.words]));

/** The ready answer for a doubt, or null when none fits well enough (then Gemini answers). */
export function storedAnswer(question: string): Solution | null {
  if (/\d\s*\/\s*\d/.test(question) || (question.match(/\d+/g) ?? []).length > 1) return null;
  const words = new Set([...keywords(question)].filter((w) => KNOWN.has(w)));
  let best: { score: number; solution: Solution } | null = null;
  for (const a of ASKS) {
    if ([...words].some((w) => !a.words.has(w))) continue;
    const score = likeness(words, a.words);
    if (!best || score > best.score) best = { score, solution: a.entry.solution };
  }
  return best && best.score >= 0.75 ? best.solution : null;
}
