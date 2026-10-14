// Shared by the recorded voices (lib/tts.ts) and the device voice in the browser.
// Maths the way a teacher says it: the voice skips or garbles bare symbols ("= 0" went unsaid).
const SAY: [RegExp, string | ((match: string) => string)][] = [
  // Two or more superscript digits are a power (10²³ is "10 to the power 23"); one alone is squared/cubed.
  [/[⁰¹²³⁴⁵⁶⁷⁸⁹]{2,}/g, (sup: string) => ` to the power ${[...sup].map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).join('')}`],
  [/²/g, ' squared'],
  [/³/g, ' cubed'],
  [/√/g, 'root '],
  [/\s*=\s*/g, ' equals '],
  [/\s*[−–]\s*/g, ' minus '],
  [/\s*\+\s*/g, ' plus '],
  [/\s*×\s*/g, ' times '],
  [/\s*÷\s*/g, ' divided by '],
  [/\s*→\s*/g, ', which gives '],
  [/π/g, 'pi'],
  [/θ/g, 'theta'],
  [/Δ/g, 'delta '],
  [/(\d)\s*%/g, '$1 percent'],
  // A fraction (not a date like 12/10/2026): device voices read 1/3 as "January 3rd" or "1 slash 3".
  [/(?<![\d/])(\d{1,3})\/(\d{1,3})(?![\d/])/g, '$1 over $2'],
];

/** The caption as it should be spoken. */
export function speakable(text: string) {
  return SAY.reduce((t, [re, word]) => (typeof word === 'string' ? t.replace(re, word) : t.replace(re, word)), text).replace(/\s{2,}/g, ' ').trim();
}
