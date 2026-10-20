// Matches a spoken quiz answer to one of its options: "three fourths", "3 by 4" and "3/4" all mean
// 3/4, and "eight" means 8. Speech-to-text writes numbers as words or digits, so both are read.

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
// Fraction bottoms said as words (halves, thirds, quarters…); the rest are a number plus "th(s)".
const BOTTOMS: Record<string, number> = { half: 2, halves: 2, third: 3, thirds: 3, quarter: 4, quarters: 4, fifth: 5, fifths: 5, eighth: 8, eighths: 8, ninth: 9, ninths: 9, twelfth: 12, twelfths: 12 };

/** The numbers in what was said, in order: "five eighths" → [5, 8]. */
export function spokenNumbers(text: string): number[] {
  return (text.toLowerCase().match(/\d+|[a-z]+/g) ?? []).flatMap((w) => {
    if (/^\d+$/.test(w)) return [Number(w)];
    if (w in BOTTOMS) return [BOTTOMS[w]!];
    const n = WORDS.indexOf(w.replace(/ths?$/, ''));
    return n >= 0 ? [n] : [];
  });
}

/**
 * The option a student said, or null if none (or more than one equally) fits. Tries each guess
 * the recogniser offers; the option whose numbers appear in the longest unbroken run wins.
 */
export function matchSpoken(heard: string[], options: string[]): number | null {
  for (const guess of heard) {
    const said = spokenNumbers(guess).join(' ');
    let best: number | null = null;
    let bestLen = 0;
    let tie = false;
    options.forEach((o, i) => {
      const nums = spokenNumbers(o);
      const fits = nums.length ? ` ${said} `.includes(` ${nums.join(' ')} `) : guess.toLowerCase().includes(o.toLowerCase());
      const len = nums.length || 1;
      if (!fits || len < bestLen) return;
      tie = len === bestLen;
      best = i;
      bestLen = len;
    });
    if (best !== null && !tie) return best;
  }
  return null;
}
