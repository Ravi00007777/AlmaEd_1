// The visitor's own device voice (Web Speech API), for lines without a recorded clip: AI-written
// lessons, and built-in lines not recorded yet. Picks the most natural English voice the device
// has, preferring Indian English; the mentor and Almo get different voices or pitches.
import { speakable } from '@/lib/speakable';

const NATURAL = /natural|neural|enhanced|premium|online|siri/i;
// Novelty and robotic character voices some systems list as English (macOS has dozens).
const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|fred|good news|jester|junior|organ|ralph|superstar|trinoids|whisper|wobble|zarvox|grandma|grandpa|rocko|eddy|flo\b|reed|sandy|shelley|kathy/i;

function ranked(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const score = (v: SpeechSynthesisVoice) =>
    (v.lang.replace('_', '-') === 'en-IN' ? 4 : 0) + (NATURAL.test(v.name) ? 3 : 0) + (/google/i.test(v.name) ? 2 : 0) + (v.localService ? 0 : 1);
  return window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().startsWith('en') && !NOVELTY.test(v.name))
    .sort((a, b) => score(b) - score(a));
}

export const deviceVoiceAvailable = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Speaks a caption; resolves when it ends (or fails). `stop()` cuts it short. */
export function sayOnDevice(text: string, who: 'mentor' | 'student'): { done: Promise<void>; stop: () => void } {
  if (!deviceVoiceAvailable()) return { done: Promise.resolve(), stop: () => {} };
  const synth = window.speechSynthesis;
  const voices = ranked();
  const u = new SpeechSynthesisUtterance(speakable(text));
  // The mentor gets the best voice; Almo the next best, so the two sound like different people.
  u.voice = (who === 'mentor' ? voices[0] : voices.find((v) => v.name !== voices[0]?.name) ?? voices[0]) ?? null;
  u.lang = u.voice?.lang ?? 'en-IN';
  u.rate = who === 'mentor' ? 0.95 : 1.05;
  u.pitch = who === 'mentor' ? 0.95 : 1.3;
  const done = new Promise<void>((resolve) => {
    u.onend = () => resolve();
    u.onerror = () => resolve();
  });
  synth.cancel();
  synth.speak(u);
  return { done, stop: () => synth.cancel() };
}
