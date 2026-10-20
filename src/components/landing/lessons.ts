// The short scripted lessons the home page's cartoon class plays, with recorded voices
// (public/voice, scripts/voice-lessons.ts). Written for a school student meeting the idea for the
// first time: short sentences, everyday comparisons, one idea per line. Each step is one caption
// and may add a line to the whiteboard; `aha` is the student's "I get it" moment.

export type Step = { who: 'mentor' | 'student'; text: string; board?: string; aha?: boolean };
export type Lesson = { key: string; chip: string; subject: string; title: string; steps: Step[] };

export const LESSONS: Lesson[] = [
  {
    key: 'maths',
    chip: 'Quadratics',
    subject: 'Maths',
    title: 'Quadratic equations',
    steps: [
      { who: 'mentor', text: 'Let’s solve x² − 5x + 6 = 0. Don’t worry, it’s easier than it looks!', board: 'x² − 5x + 6 = 0' },
      { who: 'student', text: 'Where do I even start?' },
      { who: 'mentor', text: 'Find two numbers that multiply to make 6 and add up to 5.', board: 'multiply to 6, add to 5' },
      { who: 'student', text: 'It’s 2 and 3! Because 2 × 3 is 6 and 2 + 3 is 5.', aha: true },
      { who: 'mentor', text: 'Yes! So x is 2 or x is 3. Put them back in to check.', board: 'x = 2  or  x = 3' },
    ],
  },
  {
    key: 'physics',
    chip: 'Newton’s laws',
    subject: 'Physics',
    title: 'Newton’s second law',
    steps: [
      { who: 'mentor', text: 'When you push something, it speeds up. The rule is: force equals mass times acceleration.', board: 'F = m × a' },
      { who: 'student', text: 'So a heavier box needs a bigger push?' },
      { who: 'mentor', text: 'Exactly! A 2 kg box speeding up by 3 m/s every second needs 2 times 3.', board: 'F = 2 × 3' },
      { who: 'student', text: 'That’s 6 newtons!', aha: true },
      { who: 'mentor', text: 'Right! Newton is just the unit we use for force.', board: 'F = 6 N' },
    ],
  },
  {
    key: 'chemistry',
    chip: 'Moles',
    subject: 'Chemistry',
    title: 'The mole concept',
    steps: [
      { who: 'mentor', text: 'A mole is just a counting word, like a dozen means 12.', board: '1 dozen = 12' },
      { who: 'student', text: 'Then how many things are in one mole?' },
      { who: 'mentor', text: 'A giant number: 6.022 × 10²³. And one mole of water weighs 18 grams.', board: '1 mole = 6.022 × 10²³' },
      { who: 'student', text: 'So 18 grams of water is exactly one mole of water!', aha: true },
      { who: 'mentor', text: 'Perfect! For water, divide the grams by 18 to get the moles.', board: 'moles = grams ÷ 18' },
    ],
  },
  {
    key: 'biology',
    chip: 'Photosynthesis',
    subject: 'Biology',
    title: 'Photosynthesis',
    steps: [
      { who: 'mentor', text: 'Plants make their own food. This is called photosynthesis.', board: 'photo = light' },
      { who: 'student', text: 'How can a plant cook without a kitchen?' },
      { who: 'mentor', text: 'Its leaves take in sunlight, water, and carbon dioxide from the air.', board: 'light + water + CO₂' },
      { who: 'student', text: 'And turn them into food!', aha: true },
      { who: 'mentor', text: 'Yes! Sugar for the plant, and oxygen for us to breathe.', board: '→ sugar + oxygen' },
    ],
  },
  {
    key: 'fractions',
    chip: 'Fractions',
    subject: 'Maths',
    title: 'Fractions (Class 5)',
    steps: [
      { who: 'mentor', text: 'Imagine a pizza cut into 4 equal slices. You eat 1 slice. You ate one fourth of the pizza!', board: '1 slice of 4 = 1/4' },
      { who: 'student', text: 'So the bottom number is how many slices there are in total?' },
      { who: 'mentor', text: 'Yes! The bottom number is the denominator: all the equal parts. The top number is the numerator: the parts you take.', board: 'numerator / denominator' },
      { who: 'mentor', text: 'Remember, the parts must be equal. If one slice is huge and one is tiny, it is not a fair fraction.', board: 'parts must be equal' },
      { who: 'student', text: 'So in one fourth, 1 is the numerator and 4 is the denominator?' },
      { who: 'mentor', text: 'Exactly! Read it as one out of four equal parts.' },
      { who: 'student', text: 'What does three fourths look like?' },
      { who: 'mentor', text: 'Take three of the four equal slices. Three out of four parts is three fourths.', board: '3 of 4 slices = 3/4' },
      { who: 'mentor', text: 'And if you eat all four slices, you ate four fourths. That is one whole pizza!', board: '4/4 = 1 whole' },
      { who: 'student', text: 'Is half a pizza the same as two slices out of four?' },
      { who: 'mentor', text: 'It is! These are called equivalent fractions. Multiply the top and the bottom by the same number.', board: '1/2 = 2/4 = 3/6' },
      { who: 'student', text: 'Why doesn’t multiplying change the amount?' },
      { who: 'mentor', text: 'Cut each slice into two smaller slices. You get more slices, but each one is smaller, so you still have the same amount of pizza.', board: 'more slices, same pizza' },
      { who: 'student', text: 'Can I also divide the top and the bottom?' },
      { who: 'mentor', text: 'Yes! Dividing both by the same number gives the simplest form. Four eighths, divide both by 4, is one half.', board: '4/8 → ÷4 → 1/2' },
      { who: 'mentor', text: 'A fraction is in its simplest form when no number except 1 divides both the top and the bottom.', board: 'simplest form: 1/2, 3/4' },
      { who: 'student', text: 'Which is bigger, three eighths or five eighths?' },
      { who: 'mentor', text: 'The bottoms are the same, so just compare the tops. Five is more than three, so five eighths is bigger!', board: '5/8 > 3/8' },
      { who: 'student', text: 'What if the tops are the same, like one third and one fifth?' },
      { who: 'mentor', text: 'Then the smaller bottom wins! Sharing one pizza between 3 people gives bigger slices than sharing it between 5.', board: '1/3 > 1/5' },
      { who: 'student', text: 'Can the top be bigger than the bottom?' },
      { who: 'mentor', text: 'Yes! Five fourths means five slices, when every pizza is cut into four. That is more than one whole pizza.', board: '5/4 is more than 1' },
      { who: 'mentor', text: 'Four slices make one whole pizza, and one slice is left over. So five fourths is one and one fourth.', board: '5/4 = 1 1/4' },
      { who: 'mentor', text: 'One and one fourth is called a mixed fraction: a whole number and a fraction together.', board: 'mixed fraction: 1 1/4' },
      { who: 'student', text: 'How do I find one third of 12 sweets?' },
      { who: 'mentor', text: 'Share the 12 sweets into 3 equal groups. Each group has 4, so one third of 12 is 4.', board: '1/3 of 12 = 12 ÷ 3 = 4' },
      { who: 'mentor', text: 'For two thirds, take two of those groups. Two groups of 4 make 8.', board: '2/3 of 12 = 8' },
      { who: 'student', text: 'How do I add one fifth and two fifths?' },
      { who: 'mentor', text: 'When the bottoms match, add only the tops. One plus two is three, so the answer is three fifths.', board: '1/5 + 2/5 = 3/5' },
      { who: 'mentor', text: 'Never add the bottoms! The bottom only tells the size of each slice, and that size stays the same.', board: 'never add the bottoms' },
      { who: 'student', text: 'What if the bottoms are different, like one half plus one fourth?' },
      { who: 'mentor', text: 'First make the bottoms the same. One half is two fourths. Two fourths plus one fourth is three fourths.', board: '2/4 + 1/4 = 3/4' },
      { who: 'student', text: 'How do I know which bottom to use?' },
      { who: 'mentor', text: 'Find a number both bottoms go into. For halves and thirds use sixths, because 2 and 3 both go into 6.', board: '1/2 = 3/6, 1/3 = 2/6' },
      { who: 'mentor', text: 'So one half plus one third is three sixths plus two sixths, which is five sixths.', board: '3/6 + 2/6 = 5/6' },
      { who: 'student', text: 'So taking away works the same way! Five sixths take away two sixths is three sixths!', aha: true },
      { who: 'mentor', text: 'Brilliant! And three sixths is the same as one half. You just learned the whole chapter!', board: '5/6 − 2/6 = 3/6 = 1/2' },
    ],
  },
];

/**
 * The recorded voice for a line: named after who says it and its exact words, so changing a
 * line can never play an old recording over it; the new line simply has no clip until
 * scripts/voice-lessons.ts records it (the device voice speaks it meanwhile).
 */
export function voiceFile(step: Step) {
  // FNV-1a, 32 bit: short, stable, and the same in the browser and in the recording script.
  let h = 0x811c9dc5;
  for (const ch of `${step.who}|${step.text}`) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `/voice/${h.toString(16).padStart(8, '0')}.m4a`;
}
