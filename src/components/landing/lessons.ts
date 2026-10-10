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
      { who: 'mentor', text: 'Find two numbers that multiply to make 6 and add up to 5.', board: '? × ? = 6     ? + ? = 5' },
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
