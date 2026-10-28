// Almo's Big Day at Home (student → AI classes → Almo's Big Day, src/app/(dashboard)/student/ai-class/big-day/):
// Class 5 fractions as one Saturday getting the house ready for Dadi, one room an episode. The rooms,
// what Almo says (fixed lines, so they are recorded like the class's: src/lib/class-lines.ts), and the
// Fair Share Cutter's geometry. Pure, so it is tested without a browser. Episode 1 is built; 2-9 are on
// the map, locked, until they are.

export type Room = {
  title: string;
  room: string;
  time: string;
  idea: string;
  note: string; // Mummy's sticky note that starts it
  dadi: string; // Dadi's voice note at its end, the hint at the next room
};

export const ROOMS: Room[] = [
  { title: 'Tiffin Trouble', room: 'Kitchen', time: '8 am', idea: 'Equal parts of a whole', note: 'Dadi arrives tonight. Get the house ready!', dadi: 'Is my room ready? My old quilt has lost its colours, I fear.' },
  { title: "Dadi's Quilt", room: 'Spare bedroom', time: '10 am', idea: 'Top and bottom numbers', note: "Dadi's quilt needs colouring.", dadi: 'Have you washed my shawl? Please hang it in the sun.' },
  { title: 'The Clothesline', room: 'Terrace', time: '11 am', idea: 'Fractions on a number line', note: "Hang Dadi's shawl in the sun.", dadi: 'I am hungry on the train! Chhotu, save me a slice of pizza.' },
  { title: 'Pizza Twins', room: 'Kitchen', time: '1 pm', idea: 'Equivalent fractions', note: 'Papa is bringing pizza.', dadi: 'Chhotu says there is lassi on the table. Drink some for me!' },
  { title: 'Sip Showdown', room: 'Dining table', time: '3 pm', idea: 'Comparing fractions', note: 'Lassi for everyone.', dadi: 'I am bringing seven cousins with me. I hope there is space!' },
  { title: 'Guest Beds', room: 'Living room', time: '4:30 pm', idea: 'Mixed fractions', note: 'Seven cousins need beds.', dadi: 'Is my halwa ready? Mummy knows the recipe.' },
  { title: "Dadi's Halwa", room: 'Kitchen', time: '5:30 pm', idea: 'Adding fractions', note: "Make Dadi's halwa.", dadi: 'How is my balcony garden? The tulsi must be thirsty!' },
  { title: 'The Balcony Garden', room: 'Balcony', time: '6:30 pm', idea: 'A fraction of a group', note: 'Water three fourths of the pots.', dadi: 'Open the door, beta, I am here!' },
  { title: 'Dadi Arrives', room: 'Whole house', time: '7:30 pm', idea: 'Everything together', note: 'Dadi is at the door!', dadi: '' },
];

// ---- Fair Share Cutter: straight knife cuts across a food, checked by the area of each piece ----

export type Pt = [number, number];
export type Food = { id: 'paratha' | 'sandwich' | 'samosa' | 'roti'; name: string; poly: Pt[] };

// Each food on a 200 x 200 board.
const circle = (r: number): Pt[] => Array.from({ length: 72 }, (_, i) => [100 + r * Math.cos((i / 72) * 2 * Math.PI), 100 + r * Math.sin((i / 72) * 2 * Math.PI)]);
export const FOODS: Record<Food['id'], Food> = {
  paratha: { id: 'paratha', name: 'paratha', poly: circle(86) },
  roti: { id: 'roti', name: 'roti', poly: circle(80) },
  sandwich: { id: 'sandwich', name: 'sandwich', poly: [[32, 32], [168, 32], [168, 168], [32, 168]] },
  samosa: { id: 'samosa', name: 'samosa', poly: [[100, 22], [178, 172], [22, 172]] },
};

export const area = (p: Pt[]) => Math.abs(p.reduce((s, [x, y], i) => s + x * p[(i + 1) % p.length]![1] - p[(i + 1) % p.length]![0] * y, 0)) / 2;

/** The part of a (convex) polygon on one side of the line a→b. */
function clip(poly: Pt[], a: Pt, b: Pt): Pt[] {
  const side = ([x, y]: Pt) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
  const out: Pt[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length]!;
    const sp = side(p);
    const sq = side(q);
    if (sp >= 0) out.push(p);
    if (sp >= 0 !== sq >= 0) {
      const t = sp / (sp - sq);
      out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
    }
  });
  return out;
}

/** The pieces a food falls into after straight cuts (each the line through two points). */
export function cutPieces(poly: Pt[], cuts: [Pt, Pt][]): Pt[][] {
  let parts = [poly];
  for (const [a, b] of cuts) parts = parts.flatMap((p) => [clip(p, a, b), clip(p, b, a)]).filter((p) => p.length >= 3 && area(p) > 1);
  return parts;
}

/** Each piece's share of the whole, biggest first. */
export const shares = (poly: Pt[], parts: Pt[][]) => parts.map((p) => area(p) / area(poly)).sort((a, b) => b - a);

/** Fair: exactly n pieces, each within 10% of a fair share (a child's knife, not a laser). */
export const isFair = (s: number[], n: number) => s.length === n && s.every((x) => Math.abs(x * n - 1) < 0.1);

// ---- Episode 1: Tiffin Trouble ----

// The hook video ends on Almo's torn paratha and his question; the child answers in the app.
export const EP1 = {
  ask: 'Hmm, they look the same to me. What do you think?',
  sharpEyes: 'You have sharp eyes! One piece is much bigger.',
  check: "Let's check! Put one piece on top of the other.",
  checked: 'Oh no! The tiny piece does not cover the big one. That is not fair.',
  needCut: 'I need a better way to cut. Can you cut it for me? Drag the knife across, and make both pieces fair!',
  // Fair Share Cutter: halves of three foods, easy to hard.
  rounds: [
    { food: 'paratha' as const, ask: 'Cut the paratha into two fair pieces, for Chhotu and me.' },
    { food: 'sandwich' as const, ask: "Now Papa's sandwich. Two fair pieces, please!" },
    { food: 'samosa' as const, ask: 'A samosa is tricky! Can you cut it into two fair pieces?' },
  ],
  fair: ['Click! Both pieces are the same size. Fair!', 'Perfect! Chhotu cannot complain now.', 'Wow, you cut the samosa fair! That was the hardest one.'],
  wobble: ['Wobble! One piece is bigger. Chhotu will complain! Try again.', 'Hmm, not quite fair. Try cutting through the middle.', 'Here is a hint: one straight cut, right through the very middle.'],
  // Almo's mistake: he cuts the roti off the middle and calls both pieces halves.
  mistake: 'My turn! I cut the roti. Look, two halves! Are they?',
  mistakeCaught: 'You caught me! Halves must be the same size. Fair means same size.',
  mistakeMissed: 'Look closely. One piece is bigger! Halves must be the same size.',
  // The mini-boss: one paratha, four fair pieces, for Mummy, Papa, Chhotu and Almo.
  boss: 'Last job in the kitchen! Mummy, Papa, Chhotu and me. Cut one paratha into four fair pieces. You get two cuts.',
  bossFair: 'Four fair pieces! Everyone gets the same. The kitchen is ready!',
  bossWobble: 'Some pieces are bigger. Try two cuts through the middle, one straight across the other.',
  // The symbol reveal: Almo's secret code on the steel tiffin lid.
  reveal: 'Here is my secret code. One of two fair pieces is one half. We write it one over two.',
  revealQuarter: 'And one of four fair pieces is one fourth. One over four!',
  dadiIntro: 'A voice note from Dadi!',
  next: 'Let us go to the spare bedroom next!',
};

/** Almo reads out Dadi's voice note at the end of a room. */
export const dadiLine = (room: number) => `Dadi says: ${ROOMS[room]!.dadi}`;

/** Every line Almo says in the built episodes, for recording. */
export function bigDayLines(): string[] {
  const { rounds, fair, wobble, ...rest } = EP1;
  return [...Object.values(rest), ...rounds.map((r) => r.ask), ...fair, ...wobble, dadiLine(0)];
}
