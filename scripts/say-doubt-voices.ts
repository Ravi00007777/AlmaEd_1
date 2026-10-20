// Records the doubt class's fixed lines (its greetings, and the discussions of the ready fraction
// answers in src/lib/fraction-doubts.json) with macOS's own voices, into public/voice/<hash>.m4a
// (voiceFile in lessons.ts), so they play as clips. The browser's device voice is silent on some
// computers (Chrome on Mac), and Gemini's free voice allows only a few lines a day. Free, no key:
//   npx tsx scripts/say-doubt-voices.ts
// Rerun after editing fraction-doubts.json; lines already recorded are skipped.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import stored from '../src/lib/fraction-doubts.json';
import { DOUBT_CLASS, voiceFile, type Step } from '../src/components/landing/lessons';
import { discussion, type Solution } from '../src/lib/doubt-discussion';
import { speakable } from '../src/lib/speakable';

// Indian-English voices: a man for the teacher (Gemini's mentor voice is male), a woman for Almo.
const VOICE = { mentor: 'Aman', student: 'Tara' } as const;
const tmp = mkdtempSync(join(tmpdir(), 'almaed-say-'));

const lines: Step[] = [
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
