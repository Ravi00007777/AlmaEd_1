// AI general classes: the maths check. Every sentence Almo says (lesson and doubt answers) and
// every line written on the board goes through here before it is spoken or drawn: fractions in
// words become digits ("three fourths" → 3/4), spoken comparisons and sums become symbols ("is bigger
// than" → >, "plus" → +), and every "=", "<", ">" is worked out exactly with rational arithmetic
// (checkMaths in fraction-solver.ts). A claim it can't read is let through; a wrong one never is.
import { checkMaths, normalise } from '../fraction-solver';
import type { SceneCommand } from './scene';

const SPOKEN: [RegExp, string][] = [
  [/\b(?:is|are)\s+(?:bigger|greater|more|larger)\s+than\b/g, '>'],
  [/\b(?:is|are)\s+(?:smaller|less)\s+than\b/g, '<'],
  [/\b(?:is|are)\s+the\s+same\s+as\b|\b(?:is|are)\s+equal\s+to\b|\bequals?\b|\bmakes?\b|\bgives?\b|\bleaves?\b|\bwe get\b/g, '='],
  [/\bplus\b/g, '+'],
  [/\bminus\b|\btake away\b/g, '-'],
  [/\btimes\b|\bmultiplied by\b/g, '*'],
  [/\bdivided by\b/g, '÷'],
];

/** The text with its spoken maths written as symbols, ready for checkMaths. */
export function asSymbols(text: string): string {
  let t = normalise(text).replace(/\.(?!\d)/g, ' . ');
  for (const [re, sym] of SPOKEN) t = t.replace(re, ` ${sym} `);
  // "1/2 of 10 is 5": "is" between two numbers is "=".
  t = t.replace(/(\d)\s+(?:is|are)\s+(?=\d)/g, '$1 = ');
  return t.replace(/\s+/g, ' ').trim();
}

/** False when the text states a wrong sum or comparison. A question ("How many eighths make one whole?") claims nothing. */
export const verifyText = (text: string) => (text.match(/[^.!?]+[.!?]*/g) ?? []).filter((s) => !s.trim().endsWith('?')).every((s) => checkMaths(asSymbols(s)));

/** False when a scene command writes wrong maths on the board. */
export const verifyScene = (c: SceneCommand) => (c.cmd === 'write_step' ? checkMaths(c.text) && verifyText(c.text) : true);
