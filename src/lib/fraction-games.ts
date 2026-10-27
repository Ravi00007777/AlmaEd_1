// Almo's fraction games in the student AI class (src/components/landing/fraction-games.tsx): the rounds,
// what Almo says in each (fixed lines, so they are recorded like the class's: src/lib/class-lines.ts),
// and the checks. Pure, so it is tested without a browser.

import type { Lang } from './lang';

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

// ---- Hindi and Hinglish ----


const HI_WORDS = ['शून्य', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ', 'दस', 'ग्यारह', 'बारह'];
const HG_WORDS = ['zero', 'ek', 'do', 'teen', 'chaar', 'paanch', 'chhah', 'saat', 'aath', 'nau', 'das', 'gyaarah', 'baarah'];
const HI_SPECIAL: Record<string, string> = { '1/2': 'आधा', '1/3': 'एक तिहाई', '2/3': 'दो तिहाई', '1/4': 'एक चौथाई', '3/4': 'तीन चौथाई' };

/** A number in words, in the language. */
export const wordIn = (n: number, lang: Lang) => (lang === 'hi' ? HI_WORDS[n] : lang === 'hinglish' ? HG_WORDS[n] : WORDS[n]) ?? String(n);
/** A fraction in words: "एक चौथाई" / "तीन बटा आठ" in Hindi; Hinglish keeps the English names ("one fourth"), as students say them. */
export const fractionIn = (n: number, d: number, lang: Lang) =>
  lang === 'hi' ? (HI_SPECIAL[`${n}/${d}`] ?? `${HI_WORDS[n] ?? n} बटा ${HI_WORDS[d] ?? d}`) : fractionWords(n, d);

type Texts = { title: string; teaches: string; intro: string };
const GAME_TEXTS: Record<Exclude<Lang, 'en'>, Record<GameId, Texts>> = {
  hi: {
    pizza: { title: 'पिज़्ज़ा पार्टी', teaches: 'पूरे के बराबर हिस्से', intro: 'पिज़्ज़ा पार्टी! पिज़्ज़ा को दोस्तों में बाँटने में मेरी मदद करो।' },
    share: { title: 'चॉकलेट बाँटो', teaches: 'समूह का एक भाग', intro: 'चॉकलेट बाँटो! चलो, दोस्तों के लिए चॉकलेट तोड़ें।' },
    jump: { title: 'चींटी की छलांग', teaches: 'संख्या रेखा पर भिन्न', intro: 'चींटी की छलांग! छोटी चींटी को सही जगह तक कूदने में मदद करो।' },
    compare: { title: 'कौन बड़ा?', teaches: 'भिन्नों की तुलना', intro: 'कौन बड़ा! मैं एक जैसी चॉकलेट के दो भिन्न दिखाती हूँ। तुम बड़ा वाला चुनो।' },
    twins: { title: 'जुड़वाँ भिन्न', teaches: 'तुल्य भिन्न', intro: 'जुड़वाँ भिन्न! दो भिन्न जुड़वाँ होती हैं जब वे बराबर हिस्सा ढकती हैं। जुड़वाँ ढूँढो!' },
    half: { title: 'आधा या नहीं?', teaches: 'आधे और 1 से तुलना', intro: 'आधा या नहीं! भिन्न लाइन से कम है, बराबर है, या ज़्यादा? चलो छाँटें!' },
    whole: { title: 'पूरा बनाओ', teaches: 'हिस्से जो पूरा बनाते हैं', intro: 'पूरा बनाओ! चॉकलेट का कुछ हिस्सा रंगा है। उसे पूरा करने के लिए कितने और टुकड़े चाहिए?' },
  },
  hinglish: {
    pizza: { title: 'Pizza Party', teaches: 'Whole ke equal parts', intro: 'Pizza Party! Pizza ko doston mein baantne mein meri help karo.' },
    share: { title: 'Chocolate Share', teaches: 'Group ka ek fraction', intro: 'Chocolate Share! Chalo, doston ke liye chocolate bar todte hain.' },
    jump: { title: 'Ant Jump', teaches: 'Number line par fractions', intro: 'Ant Jump! Chhoti cheenti ko sahi jagah tak jump karne mein help karo.' },
    compare: { title: 'Bigger or Smaller?', teaches: 'Fractions compare karna', intro: 'Bigger or Smaller! Main same chocolate ke do fractions dikhati hoon. Tum bada wala chuno.' },
    twins: { title: 'Fraction Twins', teaches: 'Equivalent fractions', intro: 'Fraction Twins! Do fractions twins hote hain jab woh same amount cover karte hain. Twin dhoondho!' },
    half: { title: 'Half or Not?', teaches: 'Half aur 1 se compare', intro: 'Half or Not! Fraction line se kam hai, barabar hai, ya zyada? Chalo sort karein!' },
    whole: { title: 'Make a Whole', teaches: 'Parts jo whole banate hain', intro: 'Make a Whole! Chocolate ka kuch part coloured hai. Use poora karne ke liye kitne aur pieces chahiye?' },
  },
};

/** A game's name, what it teaches and Almo's intro, in the language. */
export function gameText(id: GameId, lang: Lang): Texts {
  if (lang === 'en') {
    const g = GAMES.find((x) => x.id === id)!;
    return { title: g.title, teaches: g.teaches, intro: g.intro };
  }
  return GAME_TEXTS[lang][id];
}

const BREAK_INTROS_IN: Record<Exclude<Lang, 'en'>, Record<GameId, string>> = {
  hi: {
    pizza: 'खेल का समय! तुमने सीखा कि भिन्न किसी पूरे के बराबर हिस्से हैं। चलो, पिज़्ज़ा को बराबर टुकड़ों में काटें!',
    share: 'खेल का समय! तुमने डिब्बों के ग्रिड में भिन्न ढूँढी। अब उसी तरह चॉकलेट बाँटो!',
    jump: 'खेल का समय! भिन्न एक पूरे से ज़्यादा भी हो सकती है। चींटी को एक के पार कूदने में मदद करो!',
    twins: 'खेल का समय! तुमने सीखा कि एक भिन्न के कई नाम हो सकते हैं। चलो, जुड़वाँ भिन्न ढूँढें!',
    compare: 'खेल का समय! तुमने भिन्नों की तुलना सीखी। क्या तुम बड़ा वाला पहचान सकते हो?',
    half: 'खेल का समय! तुमने भिन्नों की आधे और एक पूरे से तुलना सीखी। चलो कुछ छाँटें!',
    whole: 'क्लास का आख़िरी खेल! चलो देखें कि पूरा बनाने के लिए कितने टुकड़े चाहिए।',
  },
  hinglish: {
    pizza: 'Game time! Tumne seekha ki fraction ek whole ke equal parts hote hain. Chalo pizza ko equal slices mein kaatein!',
    share: 'Game time! Tumne boxes ke grid mein fractions dhoondhe. Ab usi tarah chocolate bar share karo!',
    jump: 'Game time! Fraction ek whole se zyada bhi ho sakta hai. Cheenti ko one ke paar jump karne mein help karo!',
    twins: 'Game time! Tumne seekha ki ek fraction ke kai naam ho sakte hain. Chalo fraction twins dhoondhein!',
    compare: 'Game time! Tumne fractions compare karna seekha. Kya tum bada wala pehchaan sakte ho?',
    half: 'Game time! Tumne fractions ko half aur one whole se compare karna seekha. Chalo kuch sort karein!',
    whole: 'Class ka last game! Chalo dekhein ki whole poora karne ke liye kitne pieces chahiye.',
  },
};
export const breakIntro = (id: GameId, lang: Lang) => (lang === 'en' ? BREAK_INTROS[id] : BREAK_INTROS_IN[lang][id]);
export const exampleIntro = (lang: Lang) =>
  lang === 'hi' ? 'अब तुम्हारी बारी! यह उदाहरण ख़ुद करके देखो।' : lang === 'hinglish' ? 'Ab tumhari baari! Yeh example khud try karo.' : EXAMPLE_INTRO;
export const gameDone = (lang: Lang) =>
  lang === 'hi' ? 'तुमने बहुत अच्छा खेला! तुम भिन्न के स्टार हो!' : lang === 'hinglish' ? 'Tumne bahut accha khela! Tum fraction star ho!' : GAME_DONE;

/** A round's lines in its game, in the language. */
export function roundLinesIn(id: GameId, r: Round, lang: Lang): Record<string, string> {
  if (lang === 'en') return roundLines(id, r);
  const hi = lang === 'hi';
  const w = (k: number) => wordIn(k, lang);
  const f = (a: number, b: number) => fractionIn(a, b, lang);
  const { n, d } = r;
  const unit = (dd: number) => (hi ? (dd === 2 ? 'आधे' : `एक बटा ${w(dd)}`) : `one ${(ORDINAL[dd] ?? [`${dd}th`])[0]}`);
  switch (id) {
    case 'pizza':
      return hi
        ? {
            cut: `पिज़्ज़ा को ${w(d)} बराबर टुकड़ों में काटो।`,
            cutHint: `टुकड़े गिनो। हमें ${w(d)} बराबर टुकड़े चाहिए, क्योंकि नीचे की संख्या ${w(d)} है।`,
            serve: `अब पिज़्ज़ा का ${f(n, d)} परोसो। ${w(n)} टुकड़े चुनो।`,
            serveHint: `ऊपर की संख्या बताती है कि कितने टुकड़े परोसने हैं। ठीक ${w(n)} चुनो।`,
            right: `वाह! ${w(d)} में से ${w(n)} टुकड़े, यानी ${f(n, d)}।`,
          }
        : {
            cut: `Pizza ko ${w(d)} equal slices mein kaato.`,
            cutHint: `Slices gino. Humein ${w(d)} equal slices chahiye, kyunki neeche ka number ${w(d)} hai.`,
            serve: `Ab pizza ka ${f(n, d)} serve karo. ${cap(w(n))} ${n === 1 ? 'slice' : 'slices'} tap karo.`,
            serveHint: `Upar ka number batata hai kitni slices serve karni hain. Bilkul ${w(n)} tap karo.`,
            right: `Yummy! ${cap(w(d))} mein se ${w(n)} slices matlab ${f(n, d)}.`,
          };
    case 'share': {
      const p = r.pieces ?? d;
      const k = (p * n) / d;
      return hi
        ? {
            ask: `इस चॉकलेट में ${w(p)} टुकड़े हैं। इसका ${f(n, d)} रिया को दो। टुकड़े चुनो।`,
            hint: `${w(p)} टुकड़ों के ${w(d)} बराबर समूह बनाओ। हर समूह में ${w(p / d)} हैं। फिर ${w(n)} समूह लो।`,
            right: `हाँ! ${w(p)} का ${f(n, d)} यानी ${w(k)} टुकड़े।`,
          }
        : {
            ask: `Is chocolate bar mein ${w(p)} pieces hain. Iska ${f(n, d)} Riya ko do. Pieces tap karo.`,
            hint: `${cap(w(p))} pieces ke ${w(d)} equal groups banao. Har group mein ${w(p / d)} hain. Phir ${w(n)} ${n === 1 ? 'group' : 'groups'} lo.`,
            right: `Haan! ${cap(w(p))} ka ${f(n, d)} matlab ${w(k)} ${k === 1 ? 'piece' : 'pieces'}.`,
          };
    }
    case 'jump':
      return hi
        ? {
            ask: `चींटी को ${f(n, d)} तक कूदने में मदद करो। हर छलांग ${unit(d)} की है।`,
            hint: `शून्य से छलांगें गिनो। हमें ${unit(d)} की ${w(n)} छलांगें चाहिए।`,
            right: n > d ? `तुम ${f(n, d)} पर पहुँचे। यह एक पूरे से ज़्यादा है!` : `तुम ${f(n, d)} पर पहुँचे। शाबाश, चींटी!`,
          }
        : {
            ask: `Cheenti ko ${f(n, d)} tak jump karne mein help karo. Har jump ${unit(d)} ka hai.`,
            hint: `Zero se jumps gino. Humein ${unit(d)} ke ${w(n)} jumps chahiye.`,
            right: n > d ? `Tum ${f(n, d)} par pahunch gaye. Yeh ek whole se zyada hai!` : `Tum ${f(n, d)} par pahunch gaye. Well done, cheenti!`,
          };
    case 'compare': {
      const [m, e] = r.other ?? [0, 1];
      const a = f(n, d);
      const b = f(m, e);
      const ans = compareAnswer(r);
      const [big, small] = ans === 'first' ? [a, b] : [b, a];
      return hi
        ? {
            ask: `कौन बड़ा है, ${a} या ${b}? बड़े वाले को चुनो, या बराबर हों तो Same दबाओ।`,
            hint: d === e ? 'दोनों के टुकड़े बराबर आकार के हैं। ज़्यादा टुकड़े मतलब ज़्यादा चॉकलेट।' : 'देखो हर चॉकलेट का कितना हिस्सा रंगा है। चॉकलेट एक जैसी हैं, तो बड़ा रंगा हिस्सा जीतता है।',
            right: ans === 'same' ? `हाँ! ${a} और ${b} बराबर हैं।` : `हाँ! ${big}, ${small} से बड़ा है।`,
          }
        : {
            ask: `Kaun bada hai, ${a} ya ${b}? Bade wale ko tap karo, ya equal hon toh Same.`,
            hint: d === e ? 'Dono ke pieces same size ke hain. Zyada pieces matlab zyada chocolate.' : 'Dekho har bar ka kitna colour hai. Bars same size ke hain, toh bada coloured part jeet-ta hai.',
            right: ans === 'same' ? `Haan! ${cap(a)} aur ${b} same amount hain.` : `Haan! ${cap(big)}, ${small} se bada hai.`,
          };
    }
    case 'twins': {
      const [a, b] = r.choices?.[twinOf(r)] ?? [n, d];
      return hi
        ? {
            ask: `${f(n, d)} का जुड़वाँ ढूँढो। किस पट्टी में उतना ही रंग है?`,
            hint: 'जुड़वाँ भिन्न पट्टी का उतना ही हिस्सा ढकती हैं। रंग कहाँ तक जाता है, मिलाकर देखो।',
            right: `हाँ! ${f(n, d)} और ${f(a, b)} जुड़वाँ हैं। दोनों बराबर हैं।`,
          }
        : {
            ask: `${cap(f(n, d))} ka twin dhoondho. Kis bar mein utna hi colour hai?`,
            hint: 'Twins bar ka same part cover karte hain. Colour kahan tak jaata hai, line up karke dekho.',
            right: `Haan! ${cap(f(n, d))} aur ${f(a, b)} twins hain. Dono same amount hain.`,
          };
    }
    case 'half': {
      const one = r.ref === 'one';
      const ans = halfAnswer(r);
      const a = f(n, d);
      if (hi) {
        const target = one ? 'एक पूरे' : 'आधे';
        return {
          ask: `क्या ${a}, ${target} से कम है, बराबर है, या ज़्यादा?`,
          hint: one ? `एक पूरा यानी ${f(d, d)}। ${w(n)} की तुलना ${w(d)} से करो।` : `${w(d)} हिस्सों का आधा ${w(d / 2)} है। ${w(n)} की तुलना ${w(d / 2)} से करो।`,
          right: `हाँ! ${a}, ${target} ${ans === 'equal' ? 'के बिल्कुल बराबर है' : ans === 'less' ? 'से कम है' : 'से ज़्यादा है'}।`,
        };
      }
      const target = one ? 'one whole' : 'half';
      return {
        ask: `Kya ${a}, ${target} se kam hai, barabar hai, ya zyada?`,
        hint: one ? `One whole matlab ${f(d, d)}. ${cap(w(n))} ko ${w(d)} se compare karo.` : `${cap(w(d))} parts ka half ${w(d / 2)} hai. ${cap(w(n))} ko ${w(d / 2)} se compare karo.`,
        right: `Haan! ${cap(a)}, ${target} ${ans === 'equal' ? 'ke bilkul barabar hai' : ans === 'less' ? 'se kam hai' : 'se zyada hai'}.`,
      };
    }
    case 'whole': {
      const k = d - n;
      return hi
        ? {
            ask: `पट्टी का ${f(n, d)} रंगा है। एक पूरा बनाने के लिए कितने और टुकड़े चाहिए?`,
            hint: `पूरे में ${w(d)} टुकड़े हैं, और ${w(n)} रंगे हैं। खाली टुकड़े गिनो।`,
            right: `हाँ! ${w(k)} और टुकड़े मिलकर ${f(d, d)}, यानी एक पूरा।`,
          }
        : {
            ask: `Bar ka ${f(n, d)} coloured hai. Ek whole banane ke liye kitne aur pieces chahiye?`,
            hint: `Whole mein ${w(d)} pieces hain, aur ${w(n)} coloured hain. Khaali pieces gino.`,
            right: `Haan! ${cap(w(k))} aur ${k === 1 ? 'piece' : 'pieces'} milkar ${f(d, d)}, matlab ek whole.`,
          };
    }
  }
}

/** Every fixed line Almo says in the games in a language (Hindi, Hinglish), for recording. */
export function gameLinesIn(lang: Exclude<Lang, 'en'>): string[] {
  return [
    ...new Set([
      ...GAMES.flatMap((g) => [gameText(g.id, lang).intro, ...g.rounds.flatMap((r) => Object.values(roundLinesIn(g.id, r, lang)))]),
      gameDone(lang),
      exampleIntro(lang),
      ...GAMES.map((g) => breakIntro(g.id, lang)),
      ...Object.values(EXAMPLE_GAMES).flatMap((e) => Object.values(roundLinesIn(e.game, e.round, lang))),
    ]),
  ];
}
