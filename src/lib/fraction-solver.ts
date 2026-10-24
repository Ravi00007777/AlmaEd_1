// Fraction sums worked out exactly, in code: "add 1/3 and 1/4", "which is bigger, 3/5 or 4/7",
// "simplify 6/8", "3/4 of 12", "how many 1/6 make 1/3"… The answer is computed, never guessed, so
// it is right every time and comes at once (no AI). The steps follow how the class teaches it (NCERT
// Maths Mela, Class 5): the same bottom first, then the tops; simplest form; mixed numbers.
// checkMaths() also checks every sum the AI writes, so a wrong one is never shown.
import type { Pic } from '@/components/landing/lessons';
import type { Solution, SolutionQuiz, SolutionStep } from './doubt-discussion';

export type Frac = { n: number; d: number };

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;
const frac = (n: number, d: number): Frac => ({ n, d });
const simplest = ({ n, d }: Frac): Frac => {
  const g = gcd(n, d) || 1;
  return { n: n / g, d: d / g };
};
const same = (a: Frac, b: Frac) => a.n * b.d === b.n * a.d;

// ---- Reading the question -------------------------------------------------------------------

const UNITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const BOTTOM_WORDS: Record<string, number> = {
  half: 2, halves: 2, third: 3, thirds: 3, fourth: 4, fourths: 4, quarter: 4, quarters: 4, fifth: 5, fifths: 5, sixth: 6, sixths: 6,
  seventh: 7, sevenths: 7, eighth: 8, eighths: 8, ninth: 9, ninths: 9, tenth: 10, tenths: 10, eleventh: 11, elevenths: 11, twelfth: 12, twelfths: 12,
};

/**
 * The question with fractions written as digits: "one third" → "1/3", "3 by 4" / "3 over 4" → "3/4",
 * "2 and a half" → "2 1/2", "×" → "*", so the parser below sees one form.
 */
export function normalise(question: string): string {
  let t = ` ${question.toLowerCase().replace(/[’']/g, '').replace(/[?!,]/g, ' ')} `;
  t = t.replace(/\b(a|an)\s+(half|third|fourth|quarter|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth)\b/g, 'one $2');
  t = t.replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\b/g, (w) => String(UNITS.indexOf(w)));
  t = t.replace(/\b(\d+)[\s-]+(halves|half|thirds?|fourths?|quarters?|fifths?|sixths?|sevenths?|eighths?|ninths?|tenths?|elevenths?|twelfths?)\b/g, (_, n, w) => `${n}/${BOTTOM_WORDS[w]}`);
  // "3 by 4" is 3/4, but not in "multiply 3 by 1/4" or "divide 6 by 2".
  t = t.replace(/(?<![\d/])\b(\d+)\s*(over|upon|by)\s*(\d+)\b(?!\/)/g, (m, a, w, b) => (w === 'by' && /\b(multipl|divid|times)/.test(t) ? m : `${a}/${b}`));
  t = t.replace(/\b(\d+)\s+and\s+(\d+\/\d+)/g, '$1 $2'); // 2 and 1/2 → 2 1/2
  // "half of 10", "how many halves in 3": no number before the word means one of it.
  t = t.replace(/\b(half|quarter|third|fourth|fifth|sixth|eighth|tenth)\s+of\b/g, (_, w) => `1/${BOTTOM_WORDS[w]} of`);
  t = t.replace(/\bhow many (halves|thirds|fourths|quarters|fifths|sixths|sevenths|eighths|ninths|tenths|twelfths)\b/g, (_, w) => `how many 1/${BOTTOM_WORDS[w]}`);
  t = t.replace(/[×x✕]\s*(?=\d)/g, '* ').replace(/÷/g, ' divided by ').replace(/[−–]/g, '-');
  return t.replace(/\s+/g, ' ').trim();
}

// A number in the question: a mixed number "2 1/2", a fraction "3/4" or a whole number "12".
const NUM = /(\d+)\s+(\d+)\/(\d+)|(\d+)\/(\d+)|(\d+)/g;
type Num = Frac & { whole: boolean; text: string };
function numbers(t: string): Num[] {
  return [...t.matchAll(NUM)].map((m) =>
    m[1] ? { n: +m[1] * +m[3]! + +m[2]!, d: +m[3]!, whole: false, text: m[0] } : m[4] ? { n: +m[4], d: +m[5]!, whole: false, text: m[0] } : { n: +m[6]!, d: 1, whole: true, text: m[0] },
  );
}

// ---- Saying and drawing fractions -----------------------------------------------------------

const ORDINAL: Record<number, [string, string]> = {
  2: ['half', 'halves'], 3: ['third', 'thirds'], 4: ['fourth', 'fourths'], 5: ['fifth', 'fifths'], 6: ['sixth', 'sixths'], 7: ['seventh', 'sevenths'],
  8: ['eighth', 'eighths'], 9: ['ninth', 'ninths'], 10: ['tenth', 'tenths'], 11: ['eleventh', 'elevenths'], 12: ['twelfth', 'twelfths'],
};
const word = (n: number) => UNITS[n] ?? String(n);
/** A fraction as a teacher says it: "three fourths", "one half", "17 over 36". */
export function say({ n, d }: Frac): string {
  if (d === 1) return word(n);
  const o = ORDINAL[d];
  return o ? `${word(n)} ${n === 1 ? o[0] : o[1]}` : `${n} over ${d}`;
}
/** As written on the board: 3/4, 5/2 written 2 1/2 when `mixed`. */
export function show({ n, d }: Frac, mixed = false): string {
  if (d === 1) return String(n);
  if (mixed && n > d) return n % d ? `${Math.floor(n / d)} ${n % d}/${d}` : String(n / d);
  return `${n}/${d}`;
}
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
// "one third is four twelfths, and …": only the fractions that change.
const renamed = (pairs: [Frac, Frac][]) => pairs.filter(([f, g]) => f.d !== g.d).map(([f, g]) => `${say(f)} is ${say(g)}`).join(', and ');
const sayMixed = (f: Frac) => (f.n > f.d && f.d > 1 && f.n % f.d ? `${word(Math.floor(f.n / f.d))} and ${say(frac(f.n % f.d, f.d))}` : say(f.d > 1 && f.n % f.d === 0 ? frac(f.n / f.d, 1) : f));
const pic = (f: Frac, kind?: Pic['kind']): Pic[] => (f.d >= 1 && f.d <= 12 && f.n >= 0 && f.n <= f.d * 3 ? [{ shaded: f.n, parts: f.d, ...(kind ? { kind } : {}) }] : []);
const step = (say: string, board: string, pics: Pic[] = []): SolutionStep => ({ who: 'mentor', say, board: board.slice(0, 30), ...(pics.length ? { pics: pics.slice(0, 2) } : {}) });

// The end of a sum: simplify, and name a fraction more than 1 as a mixed number.
function finish(r: Frac, steps: SolutionStep[]): Frac {
  const s = simplest(r);
  if (s.n !== r.n) {
    const g = r.n / s.n;
    steps.push(step(`Simplify it: divide the top and the bottom by ${g}. ${cap(say(r))} is ${say(s)}.`, `${show(r)} = ${show(s)}`));
  }
  if (s.n > s.d && s.d > 1 && s.n % s.d) steps.push(step(`That is more than one whole: ${say(s)} is ${sayMixed(s)}.`, `${show(s)} = ${show(s, true)}`, pic(s)));
  return s;
}

const quizOf = (question: string, right: string, wrong: string[], hint: string): SolutionQuiz | undefined => {
  const options = [right, ...wrong.filter((w) => w !== right)].filter((o, i, a) => a.indexOf(o) === i).slice(0, 3);
  if (options.length < 3) return undefined;
  // The right option in a fixed but varied place, so it isn't always first.
  const at = (right.length + question.length) % 3;
  [options[0], options[at]] = [options[at]!, options[0]!];
  return { question, options, answer: at, hint };
};

// ---- The sums -------------------------------------------------------------------------------

type Op = 'add' | 'sub' | 'mul' | 'div' | 'of' | 'compare' | 'simplify' | 'equivalent' | 'mixed' | 'improper' | 'decimal' | 'howmany' | 'order' | 'part' | 'reciprocal' | 'meaning';

// "What fraction of a day is 6 hours?": how many of the smaller unit make one of the bigger.
const WHOLES: Record<string, [number, string]> = {
  day: [24, 'hours'], hour: [60, 'minutes'], minute: [60, 'seconds'], week: [7, 'days'], year: [12, 'months'],
  metre: [100, 'centimetres'], meter: [100, 'centimetres'], kilogram: [1000, 'grams'], kg: [1000, 'grams'], litre: [1000, 'millilitres'],
  rupee: [100, 'paise'], dozen: [12, 'things'],
};
const wholeUnit = (t: string) => /what fraction of (?:a |an |the |one )?(day|hour|minute|week|year|metre|meter|kilogram|kg|litre|rupee|dozen)\b/.exec(t)?.[1];

function opOf(t: string, nums: Num[]): Op | null {
  if (/how many .*\b(make|in|fit)\b/.test(t) && nums.length === 2) return 'howmany';
  if (nums.length >= 3 && nums.length <= 5 && nums.every((x) => !x.whole) && /\b(arrange|order|ascending|descending|smallest|biggest|largest|greatest)\b/.test(t)) return 'order';
  if (/what fraction\b/.test(t) && nums.every((x) => x.whole) && (nums.length === 2 || (nums.length === 1 && wholeUnit(t)))) return 'part';
  if (nums.length === 1 && !nums[0]!.whole && /\breciprocal\b/.test(t)) return 'reciprocal';
  if (nums.length === 2 && !nums[0]!.whole && !nums[1]!.whole && /\b(same as|equal to|equals|equivalent to)\b/.test(t)) return 'compare';
  if (/\b(compare|bigger|greater|larger|smaller|less|more|biggest|smallest)\b|[<>]/.test(t) && nums.length === 2 && !/\b(add|plus|subtract|minus)\b/.test(t)) return 'compare';
  if (/\b(add|plus|sum|total|altogether|together|in all)\b|\+/.test(t)) return 'add';
  if (/\b(subtract|minus|take away|difference|less|left|remain|remains|remaining)\b|\btake\b.*\baway\b|\s-\s/.test(t)) return 'sub';
  if (/divided by|\bdivide\b/.test(t)) return 'div';
  if (/\b(multiply|times|product)\b|\*/.test(t)) return 'mul';
  if (nums.length === 2 && !nums[0]!.whole && !nums[1]!.whole && /\bof\b/.test(t)) return 'mul'; // 1/2 of 1/2
  if (nums.length === 2 && !nums[0]!.whole && nums[1]!.whole && /\bof\b/.test(t)) return 'of';
  // "12 sweets, I gave 1/3 to my friend: how many did I give?"
  if (nums.length === 2 && nums[0]!.whole !== nums[1]!.whole && /\bhow (many|much)\b/.test(t) && /\b(gave|give|ate|eat|eats|spent|spend|used|use|got|get|gets|took|take|share|shared|of)\b/.test(t)) return 'of';
  if (nums.length === 1 && /\b(simplify|simplest|lowest|reduce)\b/.test(t)) return 'simplify';
  if (nums.length === 1 && /\bequivalent\b/.test(t)) return 'equivalent';
  if (nums.length === 1 && /\bdecimal\b/.test(t)) return 'decimal';
  if (nums.length === 1 && /\bimproper\b/.test(t) && /\s\d+\/\d+/.test(` ${nums[0]!.text}`) && nums[0]!.text.includes(' ')) return 'improper';
  if (nums.length === 1 && /\b(mixed|whole)\b/.test(t)) return 'mixed';
  // "What is 1/4?", "what does 3/5 mean?", "explain 2/3": what that fraction is.
  if (nums.length === 1 && !nums[0]!.whole && nums[0]!.d >= 2 && /\b(what is|whats|what does|what do|mean|meaning|means|explain|tell me about|what are)\b/.test(t)) return 'meaning';
  return null;
}

function addSub(a: Frac, b: Frac, minus: boolean): Solution | null {
  if (minus && a.n * b.d < b.n * a.d) return null; // Class 5 doesn't go below zero
  const sign = minus ? '−' : '+';
  const verb = minus ? 'take away' : 'plus';
  const steps: SolutionStep[] = [];
  const L = lcm(a.d, b.d);
  const A = frac(a.n * (L / a.d), L);
  const B = frac(b.n * (L / b.d), L);
  if (a.d === b.d) {
    steps.push(step(`The bottoms are the same, ${a.d}, so all the pieces are the same size. We only ${minus ? 'subtract' : 'add'} the tops.`, `${show(a)} ${sign} ${show(b)}`, [...pic(a), ...pic(b)]));
  } else {
    steps.push(step(`The bottoms, ${a.d} and ${b.d}, are different, so the pieces are different sizes. First make the bottoms the same.`, `${show(a)} ${sign} ${show(b)} = ?`, [...pic(a), ...pic(b)]));
    steps.push(step(`${L} is the smallest number both ${a.d} and ${b.d} go into. ${cap(renamed([[a, A], [b, B]]))}.`, `${show(A)} ${sign} ${show(B)}`));
  }
  const r = frac(minus ? A.n - B.n : A.n + B.n, L);
  steps.push(step(`Now ${minus ? 'subtract' : 'add'} the tops and keep the bottom: ${A.n} ${minus ? 'minus' : 'plus'} ${B.n} is ${r.n}. So it is ${say(r)}.`, `= ${show(r)}`, pic(r)));
  const s = finish(r, steps);
  // The quiz: a sum like it (the first top one more, so a take-away stays above zero), with the usual
  // mistake (doing the same to the bottoms) as an option.
  const p = frac(a.n + 1, a.d);
  const qa = simplest(frac(minus ? p.n * b.d - b.n * p.d : p.n * b.d + b.n * p.d, p.d * b.d));
  const wrongN = minus ? Math.abs(p.n - b.n) : p.n + b.n;
  const wrongD = minus ? Math.abs(p.d - b.d) || p.d : p.d + b.d;
  return {
    subject: 'Maths',
    title: minus ? 'Subtracting fractions' : 'Adding fractions',
    steps,
    answer: `${show(a, true)} ${sign} ${show(b, true)} = ${show(s, true)}`,
    quiz: quizOf(
      `What is ${say(p)} ${verb} ${say(b)}?`,
      show(qa, true),
      [`${wrongN}/${wrongD}`, show(simplest(frac(qa.n + qa.d, qa.d * 2)), true)],
      a.d === b.d ? 'The bottoms are the same: only the tops change.' : `Make both bottoms ${L} first, then ${minus ? 'subtract' : 'add'} only the tops.`,
    ),
  };
}

function compare(a: Frac, b: Frac): Solution {
  const steps: SolutionStep[] = [];
  const big = a.n * b.d > b.n * a.d ? a : b;
  const small = big === a ? b : a;
  const equal = same(a, b);
  if (a.d === b.d) {
    steps.push(step(`The bottoms are the same, ${a.d}, so the pieces are the same size. Just compare the tops: ${a.n} and ${b.n}.`, `${show(a)} or ${show(b)}?`, [...pic(a, 'bar'), ...pic(b, 'bar')]));
  } else if (a.n === b.n) {
    steps.push(step(`The tops are the same, ${a.n}. The smaller bottom means bigger pieces, so the fraction with the smaller bottom is bigger.`, `${show(a)} or ${show(b)}?`, [...pic(a, 'bar'), ...pic(b, 'bar')]));
  } else if ((a.n - a.d) * (b.n - b.d) < 0) {
    steps.push(step(`Compare each with 1. ${cap(say(big))} has a top bigger than its bottom, so it is more than 1; ${say(small)} is less than 1.`, `${show(small)} < 1 < ${show(big)}`, [...pic(small, 'bar'), ...pic(big, 'bar')]));
  } else {
    const L = lcm(a.d, b.d);
    const A = frac(a.n * (L / a.d), L);
    const B = frac(b.n * (L / b.d), L);
    steps.push(step(`The bottoms are different, so make them the same. ${L} works for both: ${renamed([[a, A], [b, B]])}.`, `${show(A)} or ${show(B)}?`, [...pic(a, 'bar'), ...pic(b, 'bar')]));
    steps.push(step(`Now the pieces are the same size, so compare the tops: ${A.n} and ${B.n}.`, equal ? `${show(A)} = ${show(B)}` : `${show(A)} ${A.n > B.n ? '>' : '<'} ${show(B)}`));
  }
  steps.push(equal ? step(`They are equal! ${cap(say(a))} and ${say(b)} are equivalent fractions.`, `${show(a)} = ${show(b)}`) : step(`So ${say(big)} is bigger than ${say(small)}.`, `${show(big)} > ${show(small)}`));
  return {
    subject: 'Maths',
    title: 'Comparing fractions',
    steps,
    answer: equal ? `${show(a)} = ${show(b)}` : `${show(big)} > ${show(small)}`,
    quiz: quizOf(`Which is bigger, ${say(frac(1, Math.max(a.d, b.d)))} or ${say(frac(1, Math.min(a.d, b.d)))}?`, show(frac(1, Math.min(a.d, b.d))), [show(frac(1, Math.max(a.d, b.d))), 'Both same'], 'The tops are the same, so the smaller bottom has bigger pieces.'),
  };
}

function mulDiv(a: Frac, b: Frac, divide: boolean): Solution | null {
  if (divide && b.n === 0) return null;
  const steps: SolutionStep[] = [];
  let by = b;
  if (divide) {
    by = frac(b.d, b.n);
    steps.push(step(`To divide by a fraction, flip it and multiply. ${cap(say(b))} flipped is ${show(by)}.`, `${show(a)} ÷ ${show(b)} = ${show(a)} × ${show(by)}`));
  }
  const r = frac(a.n * by.n, a.d * by.d);
  steps.push(step(`Multiply the tops, ${a.n} times ${by.n} is ${r.n}, and the bottoms, ${a.d} times ${by.d} is ${r.d}.`, `${show(a)} × ${show(by)} = ${show(r)}`));
  const s = finish(r, steps);
  return {
    subject: 'Maths',
    title: divide ? 'Dividing fractions' : 'Multiplying fractions',
    steps,
    answer: `${show(a, true)} ${divide ? '÷' : '×'} ${show(b, true)} = ${show(s, true)}`,
    quiz: divide
      ? quizOf('How many halves are there in 2?', '4', ['1', '2'], 'Each whole has 2 halves. How many halves are in 2 wholes?')
      : quizOf(`What is ${say(frac(1, 2))} times ${say(frac(1, 3))}?`, '1/6', ['2/5', '1/5'], 'Multiply the tops, then multiply the bottoms.'),
  };
}

function fractionOf(a: Frac, n: number): Solution {
  const steps: SolutionStep[] = [];
  const r = frac(a.n * n, a.d);
  if (n % a.d === 0) {
    const each = n / a.d;
    const sweets = n <= 24 && a.n <= a.d ? [{ shaded: a.n, parts: a.d, sweets: n }] : [];
    steps.push(step(`Share the ${n} into ${a.d} equal groups. Each group has ${n} divided by ${a.d}, which is ${each}.`, `${n} ÷ ${a.d} = ${each}`, sweets));
    steps.push(step(a.n === 1 ? `One group is ${say(a)}. So ${say(a)} of ${n} is ${each}.` : `${cap(say(a))} means ${a.n} of those groups: ${a.n} times ${each} is ${a.n * each}.`, `${show(a)} of ${n} = ${a.n * each}`));
    return { subject: 'Maths', title: 'A fraction of a number', steps, answer: `${show(a)} of ${n} = ${a.n * each}`, quiz: quizOf('What is one fourth of 8?', '2', ['4', '32'], 'Share 8 into 4 equal groups. How many are in each group?') };
  } else {
    steps.push(step(`${show(a)} of ${n} means ${a.n} times ${n}, shared into ${a.d}: ${a.n * n} over ${a.d}.`, `${show(a)} × ${n} = ${show(r)}`));
  }
  const s = finish(r, steps);
  return {
    subject: 'Maths',
    title: 'A fraction of a number',
    steps,
    answer: `${show(a)} of ${n} = ${show(s, true)}`,
    quiz: quizOf('What is one fourth of 8?', '2', ['4', '32'], 'Share 8 into 4 equal groups. How many are in each group?'),
  };
}

function howMany(piece: Frac, whole: Frac): Solution | null {
  const r = simplest(frac(whole.n * piece.d, whole.d * piece.n));
  const L = lcm(piece.d, whole.d);
  const W = frac(whole.n * (L / whole.d), L);
  const P = frac(piece.n * (L / piece.d), L);
  if (P.n === 0) return null;
  const steps = [
    step(`Write both in the same size of pieces, ${ORDINAL[L]?.[1] ?? `${L}ths`}: ${renamed([[whole, W], [piece, P]]) || `both already are`}.`, `${show(whole)} = ${show(W)}`, [...pic(whole, 'bar'), ...pic(W, 'bar')]),
    step(`So how many ${show(P)} fit in ${show(W)}? ${W.n} divided by ${P.n}: ${sayMixed(r)}.`, `${W.n} ÷ ${P.n} = ${show(r, true)}`),
  ];
  return {
    subject: 'Maths',
    title: 'How many pieces make it',
    steps,
    answer: `${show(r, true)} pieces of ${show(piece)} make ${show(whole)}`,
    quiz: quizOf('How many one-fourth pieces make one half?', '2', ['4', '1'], 'Cut a half into 2 equal pieces. What is each piece called?'),
  };
}

function order(fs: Frac[], descending: boolean, pick: 'smallest' | 'biggest' | null): Solution {
  const L = fs.reduce((l, f) => lcm(l, f.d), 1);
  const named = fs.map((f) => ({ f, F: frac(f.n * (L / f.d), L) }));
  const sorted = [...named].sort((x, y) => (descending ? y.F.n - x.F.n : x.F.n - y.F.n));
  const sign = descending ? ' > ' : ' < ';
  const line = sorted.map((x) => show(x.f)).join(sign);
  const ties = sorted.some((x, i) => i > 0 && x.F.n === sorted[i - 1]!.F.n);
  const steps = [
    step(fs.every((f) => f.d === fs[0]!.d) ? `The bottoms are all ${L}, so the pieces are the same size.` : `Make all the bottoms the same: ${L} works for all of them. ${cap(renamed(named.map((x) => [x.f, x.F])))}.`, named.map((x) => show(x.F)).join(', ').slice(0, 30), fs.slice(0, 2).flatMap((f) => pic(f, 'bar'))),
    step(`Now compare the tops: ${sorted.map((x) => x.F.n).join(', ')}, ${descending ? 'biggest first' : 'smallest first'}.`, sorted.map((x) => show(x.F)).join(ties ? ', ' : sign).slice(0, 30)),
  ];
  if (pick) {
    const one = pick === 'smallest' ? sorted.at(descending ? -1 : 0)! : sorted.at(descending ? 0 : -1)!;
    steps.push(step(`So the ${pick} is ${say(one.f)}.`, `${pick}: ${show(one.f)}`));
    return { subject: 'Maths', title: 'Ordering fractions', steps, answer: `The ${pick} is ${show(one.f)}`, quiz: quizOf('Which is the smallest: one half, one fourth or one eighth?', '1/8', ['1/2', '1/4'], 'The tops are the same, so the biggest bottom has the smallest pieces.') };
  }
  steps.push(step(`So, in order: ${sorted.map((x) => say(x.f)).join(', ')}.`, ties ? sorted.map((x) => show(x.f)).join(', ') : line));
  return { subject: 'Maths', title: 'Ordering fractions', steps, answer: ties ? sorted.map((x) => show(x.f)).join(', ') : line, quiz: quizOf('Which is the smallest: one half, one fourth or one eighth?', '1/8', ['1/2', '1/4'], 'The tops are the same, so the biggest bottom has the smallest pieces.') };
}

// "A cake cut into 8 pieces, I ate 3": 3 of 8 equal parts. With a unit: "6 hours of a day" is 6 of 24.
function partOf(part: number, whole: number, unit: [string, string] | null): Solution | null {
  if (!whole || part > whole) return null;
  const r = frac(part, whole);
  const steps: SolutionStep[] = [
    unit
      ? step(`One ${unit[0]} has ${whole} ${unit[1]}. So ${part} ${unit[1]} is ${part} parts out of ${whole} equal parts.`, `${part} of ${whole} = ${show(r)}`)
      : step(`The whole has ${whole} equal parts and we take ${part} of them. That is ${part} over ${whole}.`, `${part} out of ${whole} = ${show(r)}`, pic(r)),
  ];
  const s = finish(r, steps);
  return {
    subject: 'Maths',
    title: 'What fraction is it',
    steps,
    answer: `${part} out of ${whole} = ${show(s)}`,
    quiz: quizOf('A roti is cut into 4 equal pieces. You eat 1. What fraction did you eat?', '1/4', ['4/1', '1/3'], 'Count the equal pieces: that is the bottom. The pieces you ate are the top.'),
  };
}

/** The question worked out exactly, or null when it isn't a fraction sum this can do (then the AI answers). */
export function solveFraction(question: string): Solution | null {
  const t = normalise(question);
  const nums = numbers(t).filter((x) => x.d > 0 && x.d <= 1000 && x.n <= 100000);
  const op = opOf(t, nums);
  if (!op) return null;
  const [a, b] = nums;
  switch (op) {
    case 'add':
    case 'sub':
      if (nums.length !== 2) return null;
      // "subtract 1/4 from 5/6", "take 1/4 away from 5/6": the second number minus the first.
      return op === 'sub' && /\b(subtract|take)\b.*\bfrom\b/.test(t) ? addSub(b!, a!, true) : addSub(a!, b!, op === 'sub');
    case 'mul':
    case 'div':
      return nums.length === 2 ? mulDiv(a!, b!, op === 'div') : null;
    case 'of':
      return a!.whole ? fractionOf(b!, a!.n) : fractionOf(a!, b!.n);
    case 'order':
      return order(nums, /\b(descending|biggest first|largest first|greatest first)\b/.test(t), /\b(smallest|least)\b/.test(t) ? 'smallest' : /\b(biggest|largest|greatest)\b/.test(t) && !/\barrange|order\b/.test(t) ? 'biggest' : null);
    case 'part': {
      const unit = wholeUnit(t);
      return partOf(nums.length === 2 ? Math.min(a!.n, b!.n) : a!.n, unit ? WHOLES[unit]![0] : Math.max(a!.n, b!.n), unit ? [unit, WHOLES[unit]![1]] : null);
    }
    case 'reciprocal': {
      const r = frac(a!.d, a!.n);
      if (!a!.n) return null;
      const steps = [
        step(`To find the reciprocal, flip the fraction: the top goes to the bottom and the bottom goes to the top.`, `${show(a!)} → ${show(r)}`),
        step(`Check: a number times its reciprocal is 1. The tops, ${a!.n} times ${a!.d}, make ${a!.n * a!.d}, and the bottoms, ${a!.d} times ${a!.n}, make ${a!.n * a!.d}: ${a!.n * a!.d} over ${a!.n * a!.d} is 1.`, `${show(a!)} × ${show(r)} = 1`),
      ];
      return { subject: 'Maths', title: 'Reciprocal', steps, answer: `The reciprocal of ${show(a!)} is ${show(r)}`, quiz: quizOf('What is the reciprocal of two fifths?', '5/2', ['2/5', '5/5'], 'Flip it: the top goes to the bottom.') };
    }
    case 'compare':
      return compare(a!, b!);
    case 'howmany':
      return howMany(a!, b!);
    case 'simplify': {
      const s = simplest(a!);
      const g = a!.n / s.n;
      const steps = [
        step(`Find the biggest number that divides both ${a!.n} and ${a!.d}. It is ${g}.`, `HCF(${a!.n}, ${a!.d}) = ${g}`, pic(a!)),
        step(g === 1 ? `Only 1 divides both, so ${say(a!)} is already in its simplest form.` : `Divide the top and the bottom by ${g}: ${say(a!)} becomes ${say(s)}. Same amount, simpler name.`, `${show(a!)} = ${show(s)}`, pic(s)),
      ];
      return { subject: 'Maths', title: 'Simplest form', steps, answer: `${show(a!)} in simplest form is ${show(s)}`, quiz: quizOf('What is six eighths in its simplest form?', '3/4', ['2/3', '6/4'], 'Divide the top and the bottom by 2.') };
    }
    case 'equivalent': {
      const m = [2, 3, 4].map((k) => frac(a!.n * k, a!.d * k));
      const steps = [
        step(`Multiply the top and the bottom by the same number. Times 2 gives ${say(m[0]!)}.`, `${show(a!)} = ${show(m[0]!)}`, [...pic(a!, 'bar'), ...pic(m[0]!, 'bar')]),
        step(`Times 3 gives ${say(m[1]!)}, and times 4 gives ${say(m[2]!)}. All show the same part of the whole.`, `${show(a!)} = ${m.map((x) => show(x)).join(' = ')}`.slice(0, 30)),
      ];
      return { subject: 'Maths', title: 'Equivalent fractions', steps, answer: `${show(a!)} = ${m.map((x) => show(x)).join(' = ')}`, quiz: quizOf('Which is equivalent to one third?', '2/6', ['2/3', '3/1'], 'Multiply the top and the bottom by the same number.') };
    }
    case 'mixed': {
      if (a!.whole || a!.n <= a!.d) return null;
      const steps: SolutionStep[] = [
        step(`Divide the top by the bottom: ${a!.n} divided by ${a!.d} is ${Math.floor(a!.n / a!.d)}, with ${a!.n % a!.d} left over.`, `${a!.n} ÷ ${a!.d} = ${Math.floor(a!.n / a!.d)} R ${a!.n % a!.d}`, pic(a!)),
        step(`So there ${Math.floor(a!.n / a!.d) === 1 ? 'is 1 whole' : `are ${Math.floor(a!.n / a!.d)} wholes`}, and ${say(frac(a!.n % a!.d, a!.d))} left: ${sayMixed(a!)}.`, `${show(a!)} = ${show(a!, true)}`),
      ];
      return { subject: 'Maths', title: 'Improper to mixed', steps, answer: `${show(a!)} = ${show(a!, true)}`, quiz: quizOf('What is seven fourths as a mixed number?', '1 3/4', ['3 1/4', '7 1/4'], 'How many fours are in seven, and what is left?') };
    }
    case 'improper': {
      const w = Math.floor(a!.n / a!.d);
      const steps = [
        step(`Each whole is ${a!.d} ${ORDINAL[a!.d]?.[1] ?? 'pieces'}. ${w} wholes are ${w} times ${a!.d}, which is ${w * a!.d} ${ORDINAL[a!.d]?.[1] ?? 'pieces'}.`, `${w} × ${a!.d} = ${w * a!.d}`, pic(a!)),
        step(`Add the ${a!.n - w * a!.d} more: ${w * a!.d} plus ${a!.n - w * a!.d} is ${a!.n}. So it is ${say(a!)}.`, `${show(a!, true)} = ${show(a!)}`),
      ];
      return { subject: 'Maths', title: 'Mixed to improper', steps, answer: `${show(a!, true)} = ${show(a!)}`, quiz: quizOf('What is two and a half as halves?', '5/2', ['3/2', '4/2'], 'Two wholes are four halves. Add one more half.') };
    }
    case 'meaning': {
      const f = a!;
      const steps = [
        step(`${cap(say(f))} means the whole is cut into ${f.d} equal parts, and we take ${f.n} of them.`, `${show(f)}: ${f.n} of ${f.d} equal parts`, pic(f)),
        step(`The bottom number, ${f.d}, tells how many equal parts the whole is cut into. The top number, ${f.n}, tells how many of those parts we take.`, `top ${f.n}, bottom ${f.d}`),
        ...(f.n > f.d ? [step(`The top is bigger than the bottom, so it is more than one whole: ${sayMixed(f)}.`, `${show(f)} = ${show(f, true)}`)] : []),
      ];
      const wrong = [f.n, f.d + 1, f.d * 2].map(String);
      return { subject: 'Maths', title: `What ${show(f)} means`, steps, answer: `${show(f)} is ${say(f)}: ${f.n} of ${f.d} equal parts`, quiz: quizOf(`In ${say(f)}, how many equal parts is the whole cut into?`, String(f.d), wrong, 'Look at the bottom number.') };
    }
    case 'decimal': {
      const v = a!.n / a!.d;
      const exact = Number.isInteger(v * 1000);
      const steps = [step(`Divide the top by the bottom: ${a!.n} divided by ${a!.d} is ${exact ? v : v.toFixed(3) + ', about'}.`, `${show(a!)} = ${exact ? v : '≈ ' + v.toFixed(3)}`, pic(a!))];
      return { subject: 'Maths', title: 'Fraction to decimal', steps, answer: `${show(a!)} = ${exact ? v : '≈ ' + v.toFixed(3)}`, quiz: quizOf('What is one half as a decimal?', '0.5', ['0.2', '1.2'], 'Divide 1 by 2.') };
    }
  }
}

// ---- Checking the AI's sums -----------------------------------------------------------------

/**
 * False when the text claims a wrong sum: "1/2 + 1/3 = 2/5", "3/4 = 6/9", "2/5 > 1/2", "7 ÷ 4 = 1 R 2".
 * Every "=", "<" and ">" between numbers and fractions is worked out exactly; text it can't read is
 * left alone.
 */
export function checkMaths(text: string): boolean {
  if (!text) return true;
  const t = text.replace(/[−–]/g, '-').replace(/[×✕]/g, '*').replace(/÷/g, ':');
  // Remainders ("7 ÷ 4 = 1 R 3"): checked on their own, then taken out.
  for (const m of t.matchAll(/(\d+)\s*:\s*(\d+)\s*=\s*(\d+)\s*R\s*(\d+)/g)) {
    if (+m[2]! === 0 || Math.floor(+m[1]! / +m[2]!) !== +m[3]! || +m[1]! % +m[2]! !== +m[4]!) return false;
  }
  const clean = t
    .replace(/(\d+)\s*:\s*(\d+)\s*=\s*(\d+)\s*R\s*(\d+)/g, ' ')
    // "(1×4)/(3×4)" is the fraction 4/12.
    .replace(/\((\d+)\s*\*\s*(\d+)\)\s*\/\s*\((\d+)\s*\*\s*(\d+)\)/g, (_, a, b, c, d) => `${+a * +b}/${+c * +d}`)
    // "3/4 of 12" is 3/4 × 12.
    .replace(/(\d+\/\d+)\s+of\s+(?=\d)/g, '$1 * ');
  const TERM = String.raw`\d+(?:\s+\d+\/\d+|\/\d+)?`;
  const EXPR = String.raw`${TERM}(?:\s*[-+*:]\s*${TERM})*`;
  const CHAIN = new RegExp(String.raw`(?<![\w/.])${EXPR}(?:\s*(?:=|<|>)\s*${EXPR})+(?![\w/.])`, 'g');
  for (const m of clean.matchAll(CHAIN)) {
    // "5 jumps of 1/2 = 2 1/2": what comes before isn't part of the sum, so it can't be checked.
    if (/\bof\s*$/.test(clean.slice(0, m.index))) continue;
    // Part of something longer it can't read ("x² − 5x + 6 = 0", "(2 + 1)/4 = 3/4"): skipped.
    if (/[-+*:=<>()²³√^]\s*$/.test(clean.slice(0, m.index))) continue;
    const parts = m[0].split(/\s*(=|<|>)\s*/);
    const values = parts.filter((_, i) => i % 2 === 0).map(evaluate);
    if (values.some((v) => v === null)) continue;
    for (let i = 1; i < parts.length; i += 2) {
      const [a, b] = [values[(i - 1) / 2]!, values[(i + 1) / 2]!];
      const diff = a.n * b.d - b.n * a.d;
      if ((parts[i] === '=' && diff !== 0) || (parts[i] === '<' && diff >= 0) || (parts[i] === '>' && diff <= 0)) return false;
    }
  }
  return true;
}

// Works out "1/2 + 3/4 * 2" (× and ÷ first), exactly. null if it can't.
export function evaluate(expr: string): Frac | null {
  const toks = expr.trim().match(/\d+\s+\d+\/\d+|\d+\/\d+|\d+|[-+*:]/g);
  if (!toks) return null;
  const val = (s: string): Frac | null => {
    const m = /^(\d+)\s+(\d+)\/(\d+)$/.exec(s) ?? undefined;
    if (m) return +m[3]! ? frac(+m[1]! * +m[3]! + +m[2]!, +m[3]!) : null;
    const f = /^(\d+)\/(\d+)$/.exec(s);
    if (f) return +f[2]! ? frac(+f[1]!, +f[2]!) : null;
    return /^\d+$/.test(s) ? frac(+s, 1) : null;
  };
  const terms: (Frac | string)[] = [];
  for (const tk of toks) terms.push(/^[-+*:]$/.test(tk) ? tk : (val(tk) ?? 'x'));
  if (terms.includes('x') || terms.length % 2 === 0) return null;
  const mul = (a: Frac, op: string, b: Frac): Frac | null => (op === '*' ? frac(a.n * b.n, a.d * b.d) : b.n ? frac(a.n * b.d, a.d * b.n) : null);
  // × and ÷ first, then + and −.
  const sums: (Frac | string)[] = [terms[0]!];
  for (let i = 1; i < terms.length; i += 2) {
    const op = terms[i] as string;
    const b = terms[i + 1] as Frac;
    if (op === '*' || op === ':') {
      const r = mul(sums.pop() as Frac, op, b);
      if (!r) return null;
      sums.push(r);
    } else sums.push(op, b);
  }
  let acc = sums[0] as Frac;
  for (let i = 1; i < sums.length; i += 2) {
    const b = sums[i + 1] as Frac;
    acc = sums[i] === '+' ? frac(acc.n * b.d + b.n * acc.d, acc.d * b.d) : frac(acc.n * b.d - b.n * acc.d, acc.d * b.d);
  }
  return acc;
}

/** The value of a quiz option or answer like "1 3/4", "7/12", "3" (× written ×), or null. */
export const valueOf = (text: string) => (/^\s*\d+(\s+\d+\/\d+|\/\d+)?\s*$/.test(text) ? evaluate(text.trim()) : null);
