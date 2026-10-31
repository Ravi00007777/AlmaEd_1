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
  { title: 'Dadi Arrives', room: 'Whole house', time: '7:30 pm', idea: 'Everything together', note: 'Dadi is at the door!', dadi: 'Thank you, beta! The house is beautiful, and you are my Home Helper.' },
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

// ---- The episodes: every room runs the same loop ----
// The hook video (its lines in src/lib/story-videos.ts, id big-day-<room>), a question about it, three
// rounds of the room's game, Almo's mistake for the child to catch, the big job, the secret code (the
// written fraction, last), and Dadi's voice note.

/** Two answers; `yes` is what Almo says to the right one, `no` to the other (then the child tries again if `retry`). */
export type Choice = { line: string; options: [string, string]; right: 0 | 1; yes: string[]; no: string[]; retry?: boolean };
export type Episode = {
  ask: Choice;
  rounds: string[]; // what Almo asks in each round
  wins: string[]; // and says when it is done
  hints: string[]; // hints that grow, after each try that isn't there yet
  mistake: Choice;
  boss: { ask: string; win: string; hint: string };
  code: string[];
  next: string;
};

export const DADI_INTRO = 'A voice note from Dadi!';

export const EPISODES: Episode[] = [
  // 1. Tiffin Trouble: the hook ends on Almo's torn paratha and his question.
  {
    ask: {
      line: 'Hmm, they look the same to me. What do you think?',
      options: ['They look fair', 'One piece is bigger'],
      right: 1,
      yes: ['You have sharp eyes! One piece is much bigger.', 'I need a better way to cut. Can you cut it for me? Drag the knife across, and make both pieces fair!'],
      no: ["Let's check! Put one piece on top of the other.", 'Oh no! The tiny piece does not cover the big one. That is not fair.', 'I need a better way to cut. Can you cut it for me? Drag the knife across, and make both pieces fair!'],
    },
    rounds: ['Cut the paratha into two fair pieces, for Chhotu and me.', "Now Papa's sandwich. Two fair pieces, please!", 'A samosa is tricky! Can you cut it into two fair pieces?'],
    wins: ['Click! Both pieces are the same size. Fair!', 'Perfect! Chhotu cannot complain now.', 'Wow, you cut the samosa fair! That was the hardest one.'],
    hints: ['Wobble! One piece is bigger. Chhotu will complain! Try again.', 'Hmm, not quite fair. Try cutting through the middle.', 'Here is a hint: one straight cut, right through the very middle.'],
    mistake: {
      line: 'My turn! I cut the roti. Look, two halves! Are they?',
      options: ['Yes, two halves', 'No, not fair'],
      right: 1,
      yes: ['You caught me! Halves must be the same size. Fair means same size.'],
      no: ['Look closely. One piece is bigger! Halves must be the same size.'],
      retry: true,
    },
    boss: {
      ask: 'Last job in the kitchen! Mummy, Papa, Chhotu and me. Cut one paratha into four fair pieces. You get two cuts.',
      win: 'Four fair pieces! Everyone gets the same. The kitchen is ready!',
      hint: 'Some pieces are bigger. Try two cuts through the middle, one straight across the other.',
    },
    code: ['Here is my secret code. One of two fair pieces is one half. We write it one over two.', 'And one of four fair pieces is one fourth. One over four!'],
    next: 'Let us go to the spare bedroom next!',
  },
  // 2. Dadi's Quilt: eight faded patches; the hook ends on Almo looking at them.
  {
    ask: {
      line: "Dadi's quilt has eight patches. Are all the patches the same size?",
      options: ['Yes, all the same', 'No, they are different'],
      right: 0,
      yes: ['Yes! Eight equal patches, like the fair pieces of a paratha.'],
      no: ['Look again. Every patch is the same size. Equal parts, just like the paratha!'],
    },
    rounds: ['Mummy says colour three of the eight patches yellow. Tap three patches!', 'Chhotu coloured some floor tiles. Which card tells how many are coloured?', 'Now a chocolate bar. Colour five of the twelve pieces!'],
    wins: ['Three yellow patches out of eight. Dadi will love it!', 'Yes! Two coloured tiles out of six.', 'Five out of twelve. You are a colouring champion!'],
    hints: ['Count again. How many did Mummy ask for?', 'Count the coloured ones for the top, and all the parts for the bottom.', 'Here is a hint: tap one part at a time, and count out loud.'],
    mistake: {
      line: 'My turn! Three of the eight patches are yellow, so I wrote eight over three. Is that right?',
      options: ['Yes, eight over three', 'No, three over eight'],
      right: 1,
      yes: ['You caught me! The bottom number tells how many parts in all. The top number tells how many we coloured.'],
      no: ['Hmm, look again. How many parts in all? That number goes at the bottom.'],
      retry: true,
    },
    boss: {
      ask: 'Last job in this room! Colour three patches yellow and two patches red. Then tell me what part is still white.',
      win: 'Three over eight is still white. The quilt looks beautiful!',
      hint: 'Count the white patches for the top, and all eight patches for the bottom.',
    },
    code: ['Here is the secret code with its grown-up names. The top number is the numerator: how many we coloured.', 'The bottom number is the denominator: how many equal parts in all.'],
    next: 'Let us go up to the terrace next!',
  },
  // 3. The Clothesline: Dadi's shawl on the terrace line; the hook ends on Chhotu's "three fourths of the way".
  {
    ask: {
      line: 'Chhotu says three fourths of the way along. Is that near the start, or near the end?',
      options: ['Near the start', 'Near the end'],
      right: 1,
      yes: ['Yes! The line has four equal gaps, and three fourths is three of them. Most of the way!'],
      no: ['Let us see. The line has four equal gaps. Three fourths is three of them. That is most of the way!'],
    },
    rounds: ['Drag the peg to three fourths of the line. Count the gaps!', 'This line has eight small gaps. Peg the sock at five eighths.', 'The line goes past one now. Peg the towel at one and a half!'],
    wins: ['Three fourths! The shawl is in the sun.', 'Five eighths, exactly right!', 'One and a half, just past the one. Wonderful!'],
    hints: ['Count the gaps from zero. How many gaps from zero to one?', 'The bottom number tells how many gaps from zero to one. The top number tells how many to hop.', 'Here is a hint: start at zero and hop one gap at a time.'],
    mistake: {
      line: 'My turn! I pegged one half after the one, because two is a big number. Is that right?',
      options: ['Yes, that is right', 'No, it goes before one'],
      right: 1,
      yes: ['You caught me! One half is less than one whole, so it lives between zero and one.'],
      no: ['Hmm, one half is half of one whole. Is that more than one, or less?'],
      retry: true,
    },
    boss: {
      ask: 'Last job on the terrace! Peg the shawl at one fourth, the sock at three fourths, and the towel at one and one fourth.',
      win: 'Everything is in the sun! Fractions live between the whole numbers too.',
      hint: 'Count the gaps from zero for each one. One whole is four gaps.',
    },
    code: ['Here is the secret code. Fractions live on the number line, between the whole numbers.', 'Three fourths is three hops of one fourth. One and one fourth is five hops: five over four!'],
    next: 'Let us have lunch in the kitchen next!',
  },
  // 4. Pizza Twins: Chhotu cut his pizza in four and ate two; Almo cut his in eight and ate four.
  {
    ask: {
      line: 'Papa brought two pizzas. Are the two pizzas the same size?',
      options: ['Yes, the same size', 'No, different sizes'],
      right: 0,
      yes: ['Yes! Two pizzas, exactly the same size. That matters!'],
      no: ['Look again. Papa ordered two pizzas exactly the same size. That matters!'],
    },
    rounds: ['Here is half a pizza. Slice the other pizza, and colour the same amount!', 'Now three fourths. Slice your pizza, and colour the same amount!', 'Use the shrink ray! Make four over eight as small as it can go.'],
    wins: ['Twins! The same amount, in different clothes.', 'Six eighths and three fourths are twins!', 'One half! That is the simplest twin of four over eight.'],
    hints: ['Look at both pizzas. Is the coloured part the same size?', 'Count the slices. For one half, half of the slices must be coloured.', 'Here is a hint: more slices means you need more of them for the same amount.'],
    mistake: {
      line: 'My turn! Chhotu ate two of four slices. I ate four of eight. Eight is bigger, so I ate more! Right?',
      options: ['Yes, you ate more', 'No, the same amount'],
      right: 1,
      yes: ['You caught me! Two fourths and four eighths are the same amount. Same amount, different clothes.'],
      no: ['Put the two pizzas side by side. Is my eaten part bigger?'],
      retry: true,
    },
    boss: {
      ask: 'Last job in the kitchen! Find every twin of one half. Tap all the cards that are the same as one half.',
      win: 'You found every twin of one half! Same amount, different clothes.',
      hint: 'A twin of one half has a top that is exactly half of its bottom.',
    },
    code: ['Here is the secret code. One over two, two over four, four over eight: equivalent fractions, the same amount.', 'Divide the top and the bottom by the same number, and you find the simplest twin.'],
    next: 'Let us go to the dining table next!',
  },
  // 5. Sip Showdown: Chhotu's lassi is three fourths full, Almo's five eighths. Each says he has more.
  {
    ask: {
      line: "Chhotu's glass is three fourths full. Mine is five eighths full. Which glass looks fuller?",
      options: ["Chhotu's glass", "Almo's glass"],
      right: 0,
      yes: ["Yes! Chhotu's lassi is a little higher. Let us find out why."],
      no: ["Look at the tops of the lassi. Chhotu's is a little higher. Let us find out why."],
    },
    rounds: ['Same glasses, with the same lines. Tap the glass with more lassi!', 'One glass is one half full. The other is three eighths full. Tap the fuller glass!', 'Two thirds, or three fourths? Tap the glass with more lassi!'],
    wins: ['Yes! Four fifths is more than two fifths. Same size pieces, more of them.', 'Right! One half is four eighths, and that is more than three eighths.', 'Three fourths is more! Just a little more than two thirds.'],
    hints: ['Look at the tops of the lassi. Which one is higher?', 'Make them twins first: give both glasses the same lines.', 'Here is a hint: hold the glasses side by side, and look at the top of the lassi.'],
    mistake: {
      line: 'My turn! This glass is one eighth full. That one is one fourth full. Eight is bigger, so one eighth is more! Right?',
      options: ['Yes, one eighth is more', 'No, one fourth is more'],
      right: 1,
      yes: ['You caught me! More pieces means smaller pieces. One fourth is more than one eighth.'],
      no: ['Pour them into the same glasses and look. Which one has more lassi?'],
      retry: true,
    },
    boss: {
      ask: 'Last job at the table! Tap the four glasses in order, from the least lassi to the most.',
      win: 'From the least to the most! Everyone gets their lassi.',
      hint: 'Find the glass with the least lassi first. Then the next one.',
    },
    code: ['Here is the secret code. When the bottom numbers are the same, the bigger top number is more.', 'And more pieces means smaller pieces. One fourth is more than one eighth.'],
    next: 'Let us get the living room ready next!',
  },
  // 6. Guest Beds: floor mattresses that sleep four, and seven cousins coming with Dadi.
  {
    ask: {
      line: 'Seven cousins are coming, and each mattress sleeps four children. Is one mattress enough?',
      options: ['Yes, one is enough', 'No, we need more'],
      right: 1,
      yes: ['Right! Four cousins fill one mattress, and three are still left.'],
      no: ['Let us count. Four cousins fill one mattress, and three are still standing!'],
    },
    rounds: ['Five cousins, and each mattress sleeps four. Tap a spot for each cousin!', 'Seven cousins this time! Give every cousin a spot.', 'Seven cousins again. Now say it the other way: how many full mattresses, and how much more?'],
    wins: ['Five fourths! One full mattress, and one fourth more.', 'Seven fourths! One full mattress, and three fourths of another.', 'One and three fourths! The same as seven fourths.'],
    hints: ['Count the cousins on the mattresses for the top number. Each mattress has four spots: that is the bottom number.', 'When the top is bigger than the bottom, we have more than one whole.', 'Here is a hint: one full mattress is four fourths. Count what is left over.'],
    mistake: {
      line: 'My turn! Two cousins must stand, because the top number can not be bigger than the bottom. Right?',
      options: ['Yes, they must stand', 'No, use another mattress'],
      right: 1,
      yes: ['You caught me! When the top is bigger than the bottom, we just have more than one whole.'],
      no: ['Look, there is a whole mattress free! Seven fourths is more than one whole.'],
      retry: true,
    },
    boss: {
      ask: 'Last job in the living room! Eleven children are sleeping here. Fill the mattresses, then pick both cards that say how many.',
      win: 'Eleven fourths, or two and three fourths. Two ways to say the same thing!',
      hint: 'Count the full mattresses for the big number, and the leftover spots for the fraction.',
    },
    code: ['Here is the secret code. When the top is bigger than the bottom, it is called an improper fraction, like seven over four.', 'And one and three fourths is a mixed fraction. The same amount, said another way.'],
    next: "Let us make Dadi's halwa next!",
  },
  // 7. Dadi's Halwa: half a cup of suji, but only a one fourth and a one eighth scoop.
  {
    ask: {
      line: 'The recipe says half a cup of suji, but I only have a one fourth scoop. Can I still measure half a cup?',
      options: ['No, we need a half cup', 'Yes, use two scoops'],
      right: 1,
      yes: ['Yes! Two one fourth scoops make one half. Twins again!'],
      no: ['Let us try. One fourth, and one more fourth: two fourths. That is one half!'],
    },
    rounds: ['First the ghee! Three eighths, then two eighths more. Fill the jug to the right amount.', 'Now the suji: one half cup and one fourth cup. Use the scoops to fill the jug!', 'Oops! I spilled one fourth from three fourths of milk. How much is left?'],
    wins: ['Five eighths! Three eighths and two eighths make five eighths.', 'Three fourths! One half is two fourths, and one more fourth makes three.', 'One half is left! Three fourths take away one fourth.'],
    hints: ['Look at the lines on the jug. Count the eighths.', 'Make the pieces the same size: one half is two fourths, or four eighths.', 'Here is a hint: pour one small scoop at a time, and watch the line.'],
    mistake: {
      line: 'My turn! One half plus one fourth: one plus one is two, two plus four is six. Two sixths! Right?',
      options: ['Yes, two sixths', 'No, three fourths'],
      right: 1,
      yes: ['You caught me! Look, the jug went past two sixths. Make the pieces the same size, then count.'],
      no: ['Pour them in and look! One half and one fourth fill much more than two sixths.'],
      retry: true,
    },
    boss: {
      ask: "Last job in the kitchen! Dadi's halwa needs one half cup of suji, one fourth cup of sugar, and one fourth cup of ghee. Pour it all into the jug.",
      win: "One whole cup! Dadi's halwa smells wonderful.",
      hint: 'Make all the pieces fourths: one half is two fourths. Then count them all.',
    },
    code: ['Here is the secret code. To add fractions, make the pieces the same size, then count them.', 'Three eighths and two eighths make five eighths. One half and one fourth make three fourths.'],
    next: "Let us water Dadi's balcony garden next!",
  },
  // 8. The Balcony Garden: twenty pots, and Mummy's note says water three fourths of them before dark.
  {
    ask: {
      line: 'Dadi has twenty pots. Can we put them in four equal rows?',
      options: ['Yes, five in each row', 'No, it can not be done'],
      right: 0,
      yes: ['Yes! Four equal rows of five pots.'],
      no: ['Let us try. Five, ten, fifteen, twenty: four rows of five!'],
    },
    rounds: ['Make four equal rows of the twenty pots, then water three of the rows!', 'Twelve slippers at the door. Make three equal groups, and put away two of them.', "Fifteen marigolds for Dadi's garland. Make five equal groups, and pick three of them."],
    wins: ['Three rows of five: fifteen pots watered. Three fourths of twenty is fifteen!', 'Eight slippers put away. Two thirds of twelve is eight!', 'Nine marigolds! Three fifths of fifteen is nine.'],
    hints: ['The bottom number tells how many equal groups to make.', 'Make the groups first. Then the top number tells how many groups to choose.', 'Here is a hint: count the equal groups, then pick that many of them.'],
    mistake: {
      line: 'My turn! Three fourths of the pots means three pots. I watered three. All done! Right?',
      options: ['Yes, three pots', 'No, fifteen pots'],
      right: 1,
      yes: ['You caught me! The bottom number says how many equal groups. Three of the four groups is fifteen pots.'],
      no: ['Look at all those thirsty pots! Make four equal groups first.'],
      retry: true,
    },
    boss: {
      ask: 'Last job on the balcony! Twenty four diyas for Dadi. Light three eighths of them, then tell me how many are lit.',
      win: 'Nine diyas glowing! Three eighths of twenty four is nine.',
      hint: 'Make eight equal groups first. Then light three of the groups.',
    },
    code: ['Here is the secret code. For three fourths of twenty, the bottom number makes four equal groups.', 'The top number picks three of the groups. Three groups of five is fifteen!'],
    next: 'Listen! Is that the doorbell?',
  },
  // 9. Dadi Arrives: the bell rings early, and Almo's own sticky notes around the house have mistakes.
  {
    ask: {
      line: 'Dadi is at the door! But my sticky notes around the house have mistakes. Will you help me fix them first?',
      options: ['Let Dadi in first', "Yes, let's fix them"],
      right: 1,
      yes: ['Thank you! Quick, before Dadi reads them!'],
      no: ['Dadi will read them! Let us fix them quickly, then open the door.'],
    },
    rounds: ['The quilt note! Three of eight patches are yellow. Which card fixes my note?', 'The clothesline note! Peg one half where it really lives.', 'The halwa note! One half and one fourth. Which card fixes my note?'],
    wins: ['Fixed! Three over eight.', 'Fixed! One half lives between zero and one.', 'Fixed! One half and one fourth make three fourths.'],
    hints: ['Remember the room where we learned it. What did we find there?', 'Think of the picture: the quilt, the line, the jug.', 'Here is a hint: the bottom number is how many equal parts in all.'],
    mistake: {
      line: 'Dadi brought a cake! I cut one big piece for me and three small ones for everyone else. Fair?',
      options: ['Yes, fair', 'No, not fair'],
      right: 1,
      yes: ['You caught me, one last time! Fair means same size. Just like the paratha this morning.'],
      no: ['Look at my big piece! Is that the same size as the others?'],
      retry: true,
    },
    boss: {
      ask: 'The cousins have three questions for you at the dinner table! Answer all three.',
      win: 'All three! The cousins say you are a fraction champion.',
      hint: 'Think of the room where we learned it: the lassi, the pots, the jug.',
    },
    code: ['Dadi cuts the cake into eight equal pieces, one for everyone. Fair means same size, all day long.', 'You helped in every room today. You are the Home Helper!'],
    next: 'What a big day! See you next time, Home Helper!',
  },
];

/** Almo reads out Dadi's voice note at the end of a room. */
export const dadiLine = (room: number) => `Dadi says: ${ROOMS[room]!.dadi}`;

/** Every line Almo says in the built rooms, for recording. */
export function bigDayLines(): string[] {
  return [DADI_INTRO, ...EPISODES.flatMap((_, i) => roomLines(i))];
}

// One room's lines, so a room loads only its own clips.
export function roomLines(i: number): string[] {
  const e = EPISODES[i]!;
  const choice = (c: Choice) => [c.line, ...c.yes, ...c.no];
  return [...choice(e.ask), ...e.rounds, ...e.wins, ...e.hints, ...choice(e.mistake), e.boss.ask, e.boss.win, e.boss.hint, ...e.code, e.next, dadiLine(i)];
}

// ---- Room 1's game: Fair Share Cutter, halves of three foods, easy to hard ----
export const CUTTER_ROUNDS: Food['id'][] = ['paratha', 'sandwich', 'samosa'];

// ---- Room 2's game: Colour the Quilt. Colour n of d parts, or read a coloured shape back into a card ----
export type QuiltRound = { kind: 'colour' | 'read'; n: number; d: number; cols: number; look: 'quilt' | 'tiles' | 'chocolate'; cards?: [number, number][] };
export const QUILT_ROUNDS: QuiltRound[] = [
  { kind: 'colour', n: 3, d: 8, cols: 4, look: 'quilt' },
  { kind: 'read', n: 2, d: 6, cols: 3, look: 'tiles', cards: [[6, 2], [2, 6], [4, 6]] },
  { kind: 'colour', n: 5, d: 12, cols: 4, look: 'chocolate' },
];
// The big job: three yellow, two red, then the card for what is still white.
export const QUILT_BOSS = { d: 8, yellow: 3, red: 2, cards: [[8, 3], [5, 8], [3, 8]] as [number, number][] };

// ---- Room 3's game: Peg It. Peg each thing at its fraction on a line from 0 to `max`, `per` gaps a whole ----
export type PegThing = { thing: 'shawl' | 'sock' | 'towel'; n: number; d: number };
export type PegRound = { max: 1 | 2; per: number; things: PegThing[] };
export const PEG_ROUNDS: PegRound[] = [
  { max: 1, per: 4, things: [{ thing: 'shawl', n: 3, d: 4 }] },
  { max: 1, per: 8, things: [{ thing: 'sock', n: 5, d: 8 }] },
  { max: 2, per: 2, things: [{ thing: 'towel', n: 3, d: 2 }] },
];
export const PEG_BOSS: PegRound = { max: 2, per: 4, things: [{ thing: 'shawl', n: 1, d: 4 }, { thing: 'sock', n: 3, d: 4 }, { thing: 'towel', n: 5, d: 4 }] };
/** Whether a peg on tick `t` (of `per` a whole) is at n/d. */
export const onFraction = (t: number, per: number, n: number, d: number) => t * d === n * per;

// ---- Room 4's game: Twin Finder. Slice a pizza to colour the same amount, or shrink a fraction to its simplest twin ----
export type Frac = [number, number];
export const twins = ([a, b]: Frac, [c, d]: Frac) => a * d === b * c;
export const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
export type TwinRound = { kind: 'match'; of: Frac; slices: number[] } | { kind: 'shrink'; of: Frac };
export const TWIN_ROUNDS: TwinRound[] = [
  { kind: 'match', of: [1, 2], slices: [2, 4, 8] },
  { kind: 'match', of: [3, 4], slices: [2, 4, 8] },
  { kind: 'shrink', of: [4, 8] },
];
export const TWIN_BOSS: { of: Frac; cards: Frac[] } = { of: [1, 2], cards: [[2, 4], [3, 4], [3, 6], [2, 3], [4, 8], [5, 10]] };

// ---- Room 5's game: Bigger or Smaller Sip. Tap the fuller glass; the big job puts four in order ----
export const more = ([a, b]: Frac, [c, d]: Frac) => a * d > c * b;
export const SIP_ROUNDS: [Frac, Frac][] = [
  [[2, 5], [4, 5]], // the same bottom number
  [[1, 2], [3, 8]], // twins from room 4
  [[2, 3], [3, 4]], // different bottoms
];
export const SIP_BOSS: Frac[] = [[2, 3], [1, 4], [5, 6], [1, 2]];

// ---- Room 6's game: Fill the Mattresses. Seat the cousins (four a mattress), then pick the card(s) that say how many ----
/** A card: a whole number (0 for none) and a fraction n/d. */
export type Card = { w: number; n: number; d: number };
export const cardValue = (c: Card) => c.w + c.n / c.d;
export type MattressRound = { cousins: number; cards: Card[] };
export const PER_MATTRESS = 4;
export const MATTRESS_ROUNDS: MattressRound[] = [
  { cousins: 5, cards: [{ w: 0, n: 4, d: 5 }, { w: 0, n: 5, d: 4 }, { w: 0, n: 1, d: 4 }] },
  { cousins: 7, cards: [{ w: 0, n: 3, d: 4 }, { w: 0, n: 4, d: 7 }, { w: 0, n: 7, d: 4 }] },
  { cousins: 7, cards: [{ w: 1, n: 3, d: 4 }, { w: 0, n: 3, d: 4 }, { w: 7, n: 1, d: 4 }] },
];
export const MATTRESS_BOSS: MattressRound = { cousins: 11, cards: [{ w: 0, n: 11, d: 4 }, { w: 3, n: 2, d: 4 }, { w: 2, n: 3, d: 4 }, { w: 0, n: 4, d: 11 }] };
/** The cards that say how many mattresses `cousins` children fill. */
export const rightCards = (r: MattressRound) => r.cards.filter((c) => Math.abs(cardValue(c) - r.cousins / PER_MATTRESS) < 1e-9);

// ---- Room 7's game: Recipe Mixer. Pour scoops into a one-cup jug marked in eighths, or say what is left ----
export type HalwaRound = { kind: 'fill'; parts: [string, Frac][]; scoops: Frac[] } | { kind: 'left'; start: Frac; spill: Frac; cards: Frac[] };
export const eighths = ([n, d]: Frac) => (8 * n) / d;
export const HALWA_ROUNDS: HalwaRound[] = [
  { kind: 'fill', parts: [['Ghee', [3, 8]], ['More ghee', [2, 8]]], scoops: [[1, 8], [1, 4]] },
  { kind: 'fill', parts: [['Suji', [1, 2]], ['More suji', [1, 4]]], scoops: [[1, 4], [1, 8]] },
  { kind: 'left', start: [3, 4], spill: [1, 4], cards: [[3, 8], [1, 2], [2, 8]] },
];
export const HALWA_BOSS: HalwaRound = { kind: 'fill', parts: [['Suji', [1, 2]], ['Sugar', [1, 4]], ['Ghee', [1, 4]]], scoops: [[1, 4], [1, 8]] };

// ---- Room 8's game: Pot Sorter. Make d equal groups of the things, choose n of them (the big job: then say how many) ----
export type PotRound = { thing: 'pot' | 'slipper' | 'marigold' | 'diya'; total: number; n: number; d: number; groups: number[]; counts?: number[] };
export const POT_ROUNDS: PotRound[] = [
  { thing: 'pot', total: 20, n: 3, d: 4, groups: [2, 4, 5] },
  { thing: 'slipper', total: 12, n: 2, d: 3, groups: [2, 3, 4] },
  { thing: 'marigold', total: 15, n: 3, d: 5, groups: [3, 5] },
];
export const POT_BOSS: PotRound = { thing: 'diya', total: 24, n: 3, d: 8, groups: [3, 4, 6, 8], counts: [3, 8, 9, 11] };

// ---- Room 9: Mistake Hunt (fix Almo's notes from rooms 2, 3 and 7), and the cousins' three questions ----
export type HuntRound = { kind: 'card'; note: string; cards: Frac[]; right: Frac } | { kind: 'peg'; note: string; peg: PegRound };
export const HUNT_ROUNDS: HuntRound[] = [
  { kind: 'card', note: '3 of 8 patches are yellow: 8/3', cards: [[8, 3], [3, 8], [3, 5]], right: [3, 8] },
  { kind: 'peg', note: '1/2 goes after the 1', peg: { max: 2, per: 2, things: [{ thing: 'shawl', n: 1, d: 2 }] } },
  { kind: 'card', note: '1/2 + 1/4 = 2/6', cards: [[2, 6], [3, 4], [2, 4]], right: [3, 4] },
];
export type BossQuestion = { ask: string; answers: string[]; right: string; misconception: Misconception };
export const DINNER_QUESTIONS: BossQuestion[] = [
  { ask: 'Which glass has more lassi: 2/3 or 3/5?', answers: ['2/3', '3/5'], right: '2/3', misconception: 'bigger-denominator' },
  { ask: 'Water 3/4 of 12 pots. How many pots?', answers: ['3', '9', '4'], right: '9', misconception: 'numerator-only' },
  { ask: 'Pour 1/4 cup, then 2/4 cup. How much?', answers: ['3/8', '3/4', '2/4'], right: '3/4', misconception: 'add-tops' },
];

// ---- Quiet assessment: which idea each room catches, logged when it took the child more than one try ----
// (ai_class_attempts, lesson "big-day"; never shown to the child). The finale asks first about what was missed most.
export const MISCONCEPTIONS = {
  'unequal-parts': 'Parts need not be equal',
  swapped: 'Top and bottom swapped',
  'not-numbers': 'Fractions are not numbers',
  'bigger-numbers': 'Bigger numbers mean a bigger fraction',
  'bigger-denominator': 'A bigger bottom means a bigger fraction',
  'no-improper': 'Improper fractions can not exist',
  'add-tops': 'Add the tops and add the bottoms',
  'numerator-only': 'The top number is the answer for a group',
  mixed: 'Everything together',
} as const;
export type Misconception = keyof typeof MISCONCEPTIONS;
/** The idea room i catches. */
export const ROOM_IDEA: Misconception[] = ['unequal-parts', 'swapped', 'not-numbers', 'bigger-numbers', 'bigger-denominator', 'no-improper', 'add-tops', 'numerator-only', 'mixed'];
/** Items about the most-missed ideas first (a stable order otherwise). */
export const byMisses = <T extends { misconception: Misconception }>(items: T[], misses: Partial<Record<Misconception, number>>) =>
  items.map((it, i) => ({ it, i })).sort((a, b) => (misses[b.it.misconception] ?? 0) - (misses[a.it.misconception] ?? 0) || a.i - b.i).map(({ it }) => it);
