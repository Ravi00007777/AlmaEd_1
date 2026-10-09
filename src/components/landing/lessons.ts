// The short scripted lessons the home page's cartoon call plays. Each step is one caption, and
// may add a line to the whiteboard; `aha` lights the student's bulb.

/** The mentor's line while an AI lesson is being written (voiced in public/voice/thinking.m4a). */
export const THINKING_LINE = 'Good question! Give me a moment to set up the board…';

export type Step = { who: 'mentor' | 'student'; text: string; board?: string; aha?: boolean };
export type Lesson = { key: string; chip: string; subject: string; title: string; steps: Step[]; keywords: RegExp };

export const LESSONS: Lesson[] = [
  {
    key: 'maths',
    chip: 'Quadratics',
    subject: 'Maths',
    title: 'Quadratic equations',
    keywords: /quadratic|factori[sz]|algebra|equation|polynomial|x²|x\^2|roots?\b|maths?\b/i,
    steps: [
      { who: 'mentor', text: 'Let’s solve x² − 5x + 6 = 0 together.', board: 'x² − 5x + 6 = 0' },
      { who: 'student', text: 'Do we need the formula?' },
      { who: 'mentor', text: 'Quicker: two numbers that multiply to 6 and add to 5.', board: '(x − 2)(x − 3) = 0' },
      { who: 'student', text: 'Oh! It’s 2 and 3!', aha: true },
      { who: 'mentor', text: 'Exactly. So x is 2 or 3. Now try the next one yourself.', board: 'x = 2  or  x = 3' },
    ],
  },
  {
    key: 'physics',
    chip: 'Newton’s laws',
    subject: 'Physics',
    title: 'Newton’s second law',
    keywords: /newton|force|accelerat|motion|mechanics|velocity|momentum|physics/i,
    steps: [
      { who: 'mentor', text: 'A 2 kg box speeds up at 3 m/s². What force pushes it?', board: 'F = m × a' },
      { who: 'student', text: 'Is it mass times acceleration?' },
      { who: 'mentor', text: 'Yes! Put the numbers in.', board: 'F = 2 kg × 3 m/s²' },
      { who: 'student', text: 'So it’s 6 newtons!', aha: true },
      { who: 'mentor', text: 'Perfect. Now, what happens if the mass doubles?', board: 'F = 6 N' },
    ],
  },
  {
    key: 'chemistry',
    chip: 'Moles',
    subject: 'Chemistry',
    title: 'The mole concept',
    keywords: /mole|molar|chemistry|stoichiometr|avogadro|atom|molecule|reaction/i,
    steps: [
      { who: 'mentor', text: 'How many moles are in 18 g of water?', board: 'n = mass ÷ molar mass' },
      { who: 'student', text: 'What’s the molar mass of water?' },
      { who: 'mentor', text: 'Hydrogen gives 2, oxygen 16, so 18 g per mole.', board: 'M(H₂O) = 2 + 16 = 18' },
      { who: 'student', text: '18 ÷ 18… one mole!', aha: true },
      { who: 'mentor', text: 'Spot on. That’s 6.022 × 10²³ molecules.', board: 'n = 1 mol' },
    ],
  },
  {
    key: 'biology',
    chip: 'Photosynthesis',
    subject: 'Biology',
    title: 'Photosynthesis',
    keywords: /photosynth|plant|leaf|chlorophyll|cell|biology|neet|glucose|respiration/i,
    steps: [
      { who: 'mentor', text: 'What does a leaf make with sunlight?', board: '6CO₂ + 6H₂O' },
      { who: 'student', text: 'Oxygen?' },
      { who: 'mentor', text: 'Yes, and glucose. Light powers the whole reaction.', board: '→ C₆H₁₂O₆ + 6O₂' },
      { who: 'student', text: 'So plants make their own food!', aha: true },
      { who: 'mentor', text: 'Exactly, that’s “photo” plus “synthesis”.', board: 'light + chlorophyll' },
    ],
  },
];

/** A typed doubt: the lesson it matches, or a short scene where the mentor takes it up live. */
export function lessonFor(question: string): Lesson {
  const q = question.trim();
  const match = LESSONS.find((l) => l.keywords.test(q));
  if (match) return match;
  const short = q.length > 34 ? `${q.slice(0, 33)}…` : q;
  return {
    key: `ask:${q}`,
    chip: '',
    subject: 'Your doubt',
    title: 'Your question',
    keywords: /$^/,
    steps: [
      { who: 'student', text: q, board: short },
      { who: 'mentor', text: 'Great question! We’ll work through it step by step, live.', board: 'step 1 → step 2 → ✓' },
      { who: 'student', text: 'Just me and you?', aha: true },
      { who: 'mentor', text: 'Just you and me, every class. Talk to us to get started.' },
    ],
  };
}
