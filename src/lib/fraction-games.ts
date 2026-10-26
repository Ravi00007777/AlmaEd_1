// Almo's fraction games in the student AI class (src/components/landing/fraction-games.tsx): the rounds,
// what Almo says in each (fixed lines, so they are recorded like the class's: src/lib/class-lines.ts),
// and the checks. Pure, so it is tested without a browser.

export type GameId = 'pizza' | 'share' | 'jump' | 'compare' | 'twins' | 'half' | 'whole';
/** n/d; `pieces` for Chocolate Share; `other` (m/e) for Bigger or Smaller; `choices` for Fraction Twins; `ref` for Half or Not. */
export type Round = { n: number; d: number; pieces?: number; other?: [number, number]; choices?: [number, number][]; ref?: 'half' | 'one' };
export type Game = { id: GameId; title: string; teaches: string; intro: string; rounds: Round[] };

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const ORDINAL: Record<number, [string, string]> = {
  2: ['half', 'halves'],
  3: ['third', 'thirds'],
  4: ['fourth', 'fourths'],
  5: ['fifth', 'fifths'],
  6: ['sixth', 'sixths'],
  8: ['eighth', 'eighths'],
  10: ['tenth', 'tenths'],
  12: ['twelfth', 'twelfths'],
};

export const word = (n: number) => WORDS[n] ?? String(n);
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** "three eighths", "one half". */
export function fractionWords(n: number, d: number) {
  const [one, many] = ORDINAL[d] ?? [`${d}th`, `${d}ths`];
  return `${word(n)} ${n === 1 ? one : many}`;
}

export const GAMES: Game[] = [
  {
    id: 'pizza',
    title: 'Pizza Party',
    teaches: 'Equal parts of a whole',
    intro: 'Pizza Party! Help me share the pizza with our friends.',
    rounds: [
      { n: 1, d: 4 },
      { n: 3, d: 8 },
      { n: 2, d: 3 },
    ],
  },
  {
    id: 'share',
    title: 'Chocolate Share',
    teaches: 'A fraction of a collection',
    intro: 'Chocolate Share! Let us break the chocolate bar for our friends.',
    rounds: [
      { n: 1, d: 3, pieces: 12 },
      { n: 3, d: 4, pieces: 8 },
      { n: 1, d: 2, pieces: 10 },
    ],
  },
  {
    id: 'jump',
    title: 'Ant Jump',
    teaches: 'Fractions on a number line',
    intro: 'Ant Jump! Help the little ant hop to the right spot on the line.',
    rounds: [
      { n: 1, d: 2 },
      { n: 3, d: 4 },
      { n: 5, d: 4 },
    ],
  },
  {
    id: 'compare',
    title: 'Bigger or Smaller?',
    teaches: 'Comparing fractions',
    intro: 'Bigger or Smaller! I show you two fractions of the same chocolate. You pick the bigger one.',
    rounds: [
      { n: 1, d: 2, other: [1, 3] },
      { n: 2, d: 5, other: [4, 5] },
      { n: 2, d: 4, other: [1, 2] },
    ],
  },
  {
    id: 'twins',
    title: 'Fraction Twins',
    teaches: 'Equivalent fractions',
    intro: 'Fraction Twins! Two fractions are twins when they cover the same amount. Find the twin!',
    rounds: [
      { n: 1, d: 2, choices: [[1, 3], [2, 4], [3, 4]] },
      { n: 1, d: 3, choices: [[2, 6], [1, 6], [2, 3]] },
      { n: 3, d: 4, choices: [[3, 8], [4, 6], [6, 8]] },
    ],
  },
  {
    id: 'half',
    title: 'Half or Not?',
    teaches: 'Comparing with a half and with 1',
    intro: 'Half or Not! Is the fraction less than, exactly, or more than the line? Let us sort!',
    rounds: [
      { n: 5, d: 8, ref: 'half' },
      { n: 3, d: 6, ref: 'half' },
      { n: 8, d: 6, ref: 'one' },
    ],
  },
  {
    id: 'whole',
    title: 'Make a Whole',
    teaches: 'Parts that make one whole',
    intro: 'Make a Whole! Some of the chocolate is coloured. How many more pieces finish it?',
    rounds: [
      { n: 3, d: 8 },
      { n: 2, d: 5 },
      { n: 4, d: 6 },
    ],
  },
];

export const GAME_DONE = 'You played so well! You are a fraction star!';

/** Pizza Party: how many slices to cut it into, and how many to serve. */
export const pizzaLines = ({ n, d }: Round) => ({
  cut: `Cut the pizza into ${word(d)} equal slices.`,
  cutHint: `Count the slices. We need ${word(d)} equal slices, because the bottom number is ${word(d)}.`,
  serve: `Now serve ${fractionWords(n, d)} of the pizza. Tap ${word(n)} ${n === 1 ? 'slice' : 'slices'}.`,
  serveHint: `The top number tells how many slices we serve. Tap exactly ${word(n)}.`,
  right: `Yummy! ${cap(word(n))} out of ${word(d)} slices is ${fractionWords(n, d)}.`,
});

/** Chocolate Share: a fraction of the bar's pieces. */
export const shareLines = ({ n, d, pieces = d }: Round) => ({
  ask: `This bar has ${word(pieces)} pieces. Give ${fractionWords(n, d)} of it to Riya. Tap the pieces.`,
  hint: `Make ${word(d)} equal groups of the ${word(pieces)} pieces. Each group has ${word(pieces / d)}. Then take ${word(n)} ${n === 1 ? 'group' : 'groups'}.`,
  right: `Yes! ${cap(fractionWords(n, d))} of ${word(pieces)} is ${word((pieces * n) / d)} ${(pieces * n) / d === 1 ? 'piece' : 'pieces'}.`,
});

/** Ant Jump: hops of one d-th along a line from 0 (to 2 when the fraction is more than one). */
export const jumpLines = ({ n, d }: Round) => ({
  ask: `Help the ant jump to ${fractionWords(n, d)}. Each hop is one ${ORDINAL[d]?.[0] ?? `${d}th`}.`,
  hint: `Count the hops from zero. We need ${word(n)} ${n === 1 ? 'hop' : 'hops'} of one ${ORDINAL[d]?.[0] ?? `${d}th`}.`,
  right: n > d ? `You landed on ${fractionWords(n, d)}. That is more than one whole!` : `You landed on ${fractionWords(n, d)}. Well done, ant!`,
});

/** Bigger or Smaller: the bigger of n/d and m/e, or the same. */
export const compareAnswer = ({ n, d, other: [m, e] = [0, 1] }: Round): 'first' | 'second' | 'same' =>
  n * e === m * d ? 'same' : n * e > m * d ? 'first' : 'second';
export const compareLines = (r: Round) => {
  const [m, e] = r.other ?? [0, 1];
  const a = fractionWords(r.n, r.d);
  const b = fractionWords(m, e);
  const answer = compareAnswer(r);
  return {
    ask: `Which is bigger, ${a} or ${b}? Tap the bigger one, or Same if they are equal.`,
    hint:
      r.d === e
        ? 'Both are cut into the same number of parts. More parts taken means more chocolate.'
        : 'Look at how much of each bar is coloured. Same size bars, so the bigger coloured part wins.',
    right: answer === 'same' ? `Yes! ${cap(a)} and ${b} are the same amount.` : `Yes! ${cap(answer === 'first' ? a : b)} is bigger than ${answer === 'first' ? b : a}.`,
  };
};

/** Fraction Twins: the choice that is the same amount as n/d. */
export const twinOf = ({ n, d, choices = [] }: Round) => choices.findIndex(([a, b]) => a * d === n * b);
export const twinsLines = (r: Round) => {
  const [a, b] = r.choices?.[twinOf(r)] ?? [r.n, r.d];
  return {
    ask: `Find the twin of ${fractionWords(r.n, r.d)}. Which bar has the same amount coloured?`,
    hint: 'Twins cover the same part of the bar. Line them up and compare how far the colour goes.',
    right: `Yes! ${cap(fractionWords(r.n, r.d))} and ${fractionWords(a, b)} are twins. They are the same amount.`,
  };
};

/** Half or Not: n/d against a half (or one whole). */
export const halfAnswer = ({ n, d, ref = 'half' }: Round): 'less' | 'equal' | 'more' => {
  const [a, b] = ref === 'half' ? [2 * n, d] : [n, d];
  return a === b ? 'equal' : a < b ? 'less' : 'more';
};
export const halfLines = (r: Round) => {
  const one = r.ref === 'one';
  const target = one ? 'one whole' : 'one half';
  const a = fractionWords(r.n, r.d);
  const answer = halfAnswer(r);
  return {
    ask: `Is ${a} less than, equal to, or more than ${target}?`,
    hint: one
      ? `One whole is ${fractionWords(r.d, r.d)}. Compare ${word(r.n)} with ${word(r.d)}.`
      : `Half of ${word(r.d)} parts is ${word(r.d / 2)} ${r.d / 2 === 1 ? 'part' : 'parts'}. Compare ${word(r.n)} with ${word(r.d / 2)}.`,
    right: `Yes! ${cap(a)} is ${answer === 'equal' ? 'exactly' : answer === 'less' ? 'less than' : 'more than'} ${target}.`,
  };
};

/** Make a Whole: how many more of the d pieces finish one whole. */
export const wholeMissing = ({ n, d }: Round) => d - n;
export const wholeLines = ({ n, d }: Round) => {
  const k = d - n;
  return {
    ask: `${cap(fractionWords(n, d))} of the bar is coloured. How many more pieces make one whole?`,
    hint: `The whole has ${word(d)} pieces, and ${word(n)} are coloured. Count the empty ones.`,
    right: `Yes! ${cap(word(k))} more ${k === 1 ? 'piece makes' : 'pieces make'} ${fractionWords(d, d)}, one whole.`,
  };
};

export const sharePieces = ({ n, d, pieces = d }: Round) => (pieces * n) / d;
/** The ticks on Ant Jump's line: up to 1, or up to 2 for a fraction more than one. */
export const jumpTicks = ({ n, d }: Round) => Math.max(1, Math.ceil(n / d)) * d;

/** A round's lines in its game. */
export const roundLines = (id: GameId, r: Round): Record<string, string> =>
  ({ pizza: pizzaLines, share: shareLines, jump: jumpLines, compare: compareLines, twins: twinsLines, half: halfLines, whole: wholeLines })[id](r);

/** Every fixed line Almo says in the games, for recording. */
export function gameLines(): string[] {
  // Shared lines ("Tap exactly two.") are one recording.
  return [...new Set(gameLinesAll())];
}
function gameLinesAll(): string[] {
  return GAMES.flatMap((g) => [g.intro, ...g.rounds.flatMap((r) => Object.values(roundLines(g.id, r)))])
    .concat(GAME_DONE, Object.values(BREAK_INTROS), EXAMPLE_INTRO)
    .concat(Object.values(EXAMPLE_GAMES).flatMap((e) => Object.values(roundLines(e.game, e.round))));
}

/**
 * Game breaks in the Fractions video class: after these lesson parts (the plan's index) the class
 * pauses for a short game that practises that part, then carries on.
 */
export const GAME_BREAKS: Record<number, GameId> = {
  0: 'pizza', // Parts of the same whole: equal parts
  1: 'share', // Playing with a grid: a fraction of a set of pieces
  2: 'twins', // Equivalent fractions: twins that cover the same amount
  3: 'compare', // Comparing fractions: the bigger of two
  4: 'jump', // Fractions greater than 1: the number line, past 1
  5: 'half', // Comparing with 1 and with a half: sort against the line
};
/** The game after the class's last part ("Try this"), just before "Class complete". */
export const FINAL_GAME: GameId = 'whole';
export const BREAK_ROUNDS = 2;

/** What Almo says to open each game break: it ties the game to the part the class just taught. */
export const BREAK_INTROS: Record<GameId, string> = {
  pizza: 'Game time! You just learned that a fraction is equal parts of a whole. Let us cut a pizza into equal slices!',
  share: 'Game time! You found fractions of a grid of boxes. Now let us share a chocolate bar the same way!',
  jump: 'Game time! A fraction can be more than one whole. Help the ant hop past one on the number line!',
  twins: 'Game time! You learned that one fraction can have many names. Let us find fraction twins!',
  compare: 'Game time! You learned to compare fractions. Can you spot the bigger one?',
  half: 'Game time! You learned to compare fractions with a half and with one whole. Let us sort some!',
  whole: 'Last game of the class! Let us see how many pieces finish a whole.',
};

/**
 * The teacher's examples the child plays in the Fractions video class: after the class step (its
 * index in FRACTIONS_CLASS.steps) whose picture this is, the call holds for one round of it. One a
 * lesson part, so the lesson keeps moving.
 */
export const EXAMPLE_GAMES: Record<number, { game: GameId; round: Round }> = {
  2: { game: 'share', round: { n: 3, d: 4, pieces: 4 } }, // top: taken, bottom: all (3 of 4)
  6: { game: 'share', round: { n: 1, d: 6, pieces: 6 } }, // a grid of 6 boxes, shade 1
  12: { game: 'pizza', round: { n: 2, d: 4 } }, // two one-fourths fit on a half
  18: { game: 'pizza', round: { n: 2, d: 3 } }, // the chikki: one third or two thirds
  28: { game: 'jump', round: { n: 5, d: 2 } }, // five jumps of a half
  34: { game: 'pizza', round: { n: 7, d: 8 } }, // seven eighths, one piece short of a whole
  41: { game: 'jump', round: { n: 4, d: 4 } }, // the ant puzzle: four fourths
};
export const EXAMPLE_INTRO = 'Your turn! Try this example yourself.';

/**
 * The game that fits a doubt (its question and the answer's title), offered after the AI doubt
 * class answers it: the most specific topic first, Pizza Party when nothing more specific fits.
 */
export function gameForDoubt(text: string): GameId {
  const t = text.toLowerCase();
  if (/improper|mixed|number line|jump|(more|greater|bigger) than (one|1)\b|more than a whole/.test(t)) return 'jump';
  if (/\bhalf\b|\bhalves\b/.test(t) && /compar|more|less|bigger|smaller|greater/.test(t)) return 'half';
  if (/equivalent|twin|same (amount|value|fraction)|different names?|simplif|reduce/.test(t)) return 'twins';
  if (/compar|bigger|greater|smaller|less than|larger|which is more/.test(t)) return 'compare';
  if (/whole|left over|make one|complete|missing|remaining/.test(t)) return 'whole';
  if (/share|group|grid|of \d+|chocolate|pieces|boxes|collection/.test(t)) return 'share';
  return 'pizza';
}

/** The AI general class (content/class5-fractions): the game after each topic, all seven games once. */
export const GENERAL_TOPIC_GAMES: Record<string, GameId> = {
  what: 'pizza', // What is a fraction
  parts: 'share', // Numerator and denominator
  line: 'jump', // Fractions on a number line
  equiv: 'twins', // Equivalent fractions
  compare: 'compare', // Comparing fractions
  addsub: 'whole', // Adding and subtracting like fractions: parts that add up to a whole
  mixed: 'half', // Mixed numbers and improper fractions: more or less than one whole
};
