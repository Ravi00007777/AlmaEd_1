// Records the student AI class's fixed lines (the NCERT Fractions lesson with its quiz hints, the praise,
// the doubt class's greetings, and the ready fraction answers in src/lib/fraction-doubts.json) with macOS's own voices, into public/voice/<hash>.m4a
// (voiceFile in lessons.ts), so they play as clips. The browser's device voice is silent on some
// computers (Chrome on Mac), and Gemini's free voice allows only a few lines a day. Free, no key:
//   npx tsx scripts/say-doubt-voices.ts
// Rerun after editing fraction-doubts.json; lines already recorded are skipped.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import stored from '../src/lib/fraction-doubts.json';
import { CLASS_PRAISE, DOUBT_CLASS, FRACTIONS_CLASS, voiceFile, type Step } from '../src/components/landing/lessons';
import { discussion, type Solution } from '../src/lib/doubt-discussion';
import { speakable } from '../src/lib/speakable';

// Indian-English voices: a man for the teacher; the student's lines (the question shown in the call) aren't said.
const VOICE = { mentor: 'Aman', student: 'Tara' } as const;
const tmp = mkdtempSync(join(tmpdir(), 'almaed-say-'));

const hints = (steps: Step[]): Step[] => steps.flatMap((s) => (s.quiz ? [{ who: 'mentor' as const, text: s.quiz.hint }] : []));
const lines: Step[] = [
  ...FRACTIONS_CLASS.steps,
  ...hints(FRACTIONS_CLASS.steps),
  ...CLASS_PRAISE.map((text) => ({ who: 'mentor' as const, text })),
  ...DOUBT_CLASS.steps,
  ...(stored as { solution: Solution }[]).flatMap(({ solution }) => [
    ...discussion(solution),
    ...(solution.quiz ? [{ who: 'mentor' as const, text: solution.quiz.hint }] : []),
  ]),
];

let made = 0;
for (const s of lines) {
  const out = `public${voiceFile(s)}`;
  if (existsSync(out)) continue;
  const aiff = join(tmp, 'line.aiff');
  execFileSync('say', ['-v', VOICE[s.who === 'mentor' ? 'mentor' : 'student'], '-o', aiff, speakable(s.text)]);
  execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '48000', aiff, out]);
  made++;
}
console.log(`${made} recorded, ${lines.length - made} already there`);
