// Records the student AI class's fixed lines in the teacher's Piper voice (src/lib/piper-voice.ts, the
// same voice /api/lesson/voice uses for live answers), into public/voice/joe/<hash>.m4a (voiceFile with
// CLASS_VOICE): the NCERT Fractions lesson and its quiz hints, the praise, the "let me work it out"
// line, the doubt class's greetings, and the ready fraction answers (src/lib/fraction-doubts.json).
// Free and offline. Rerun after editing any of them; lines already recorded are skipped:
//   npx tsx scripts/piper-voices.ts
// Needs macOS's afconvert (WAV -> AAC, about a tenth of the size).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import stored from '../src/lib/fraction-doubts.json';
import { CLASS_PRAISE, CLASS_VOICE, DOUBT_CLASS, FRACTIONS_CLASS, OPENERS, STILL_THINKING, DOUBT_SORRY, THINKING, voiceFile, type Step } from '../src/components/landing/lessons';
import { discussion, type Solution } from '../src/lib/doubt-discussion';
import { speakPiper } from '../src/lib/piper-voice';

const tmp = mkdtempSync(join(tmpdir(), 'almaed-piper-'));
mkdirSync(`public/voice/${CLASS_VOICE}`, { recursive: true });

const mentor = (text: string): Step => ({ who: 'mentor', text });
const hints = (steps: Step[]) => steps.flatMap((s) => (s.quiz ? [mentor(s.quiz.hint)] : []));
// The student's lines (the question shown in the call) aren't said.
const CLASS_LINES: Step[] = [
  ...FRACTIONS_CLASS.steps,
  ...hints(FRACTIONS_CLASS.steps),
  ...CLASS_PRAISE.map(mentor),
  ...OPENERS.map(mentor),
  mentor(THINKING),
  mentor(STILL_THINKING),
  ...Object.values(DOUBT_SORRY).map(mentor),
  ...DOUBT_CLASS.steps,
  ...(stored as { solution: Solution }[]).flatMap(({ solution }) => [...discussion(solution), ...(solution.quiz ? [mentor(solution.quiz.hint)] : [])]),
].filter((s) => s.who === 'mentor');

let made = 0;
for (const s of CLASS_LINES) {
  const out = `public${voiceFile(s, CLASS_VOICE)}`;
  if (existsSync(out)) continue;
  const wav = join(tmp, 'line.wav');
  writeFileSync(wav, speakPiper(s.text));
  execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '48000', wav, out]);
  made++;
}
console.log(`${made} recorded, ${CLASS_LINES.length - made} already there`);
