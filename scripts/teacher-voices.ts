// Records every teacher line, the student AI class's (src/lib/class-lines.ts) and the home page's
// lessons, in the teacher's Gemini voice (VOICES.mentor in src/lib/tts.ts), into
// public/voice/teacher/<hash>.m4a, and lists each one in src/components/landing/teacher-clips.json so
// it plays instead of the older recording (Piper "joe", or the home page's first Gemini voice). The
// AI class's lines go first. Lines already recorded are skipped, so it can be stopped and run again:
//   npx tsx --env-file=.env.local scripts/teacher-voices.ts
// After changing the teacher's voice, empty teacher-clips.json and public/voice/teacher, then rerun.
// Needs GEMINI_API_KEY with billing on (the free tier allows about 10 lines a day: it stops when the
// day's quota is gone) and macOS's afconvert (WAV -> AAC).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DOUBT_CLASS, LESSONS, PRAISE, clipName, type Step } from '../src/components/landing/lessons';
import { CLASS_LINES } from '../src/lib/class-lines';
import { speak } from '../src/lib/tts';

const key = process.env.GEMINI_API_KEY;
if (!key) throw new Error('Set GEMINI_API_KEY (e.g. --env-file=.env.local)');
const LIST = 'src/components/landing/teacher-clips.json';
const tmp = mkdtempSync(join(tmpdir(), 'almaed-gemini-'));
mkdirSync('public/voice/teacher', { recursive: true });

const done = new Set<string>(JSON.parse(readFileSync(LIST, 'utf8')));
const mentor = (text: string): Step => ({ who: 'mentor', text });
const HOME_LINES = [
  ...LESSONS.flatMap((l) => l.steps.flatMap((s) => [s, ...(s.quiz ? [mentor(s.quiz.hint)] : [])])),
  ...PRAISE.map(mentor),
  ...DOUBT_CLASS.steps,
].filter((s) => s.who === 'mentor');
const LINES = [...CLASS_LINES, ...HOME_LINES];
const todo = [...new Map(LINES.map((s) => [clipName(s), s])).entries()].filter(([name]) => !(done.has(name) && existsSync(`public/voice/teacher/${name}.m4a`)));
console.log(`${todo.length} to record, ${done.size} already`);

const save = () => writeFileSync(LIST, `${JSON.stringify([...done].sort(), null, 2)}\n`);
let stop = false;

async function record(name: string, text: string) {
  for (let attempt = 0; attempt < 5 && !stop; attempt++) {
    try {
      const wav = join(tmp, `${name}.wav`);
      writeFileSync(wav, await speak(text, 'mentor', key!));
      execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '64000', wav, `public/voice/teacher/${name}.m4a`]);
      done.add(name);
      save();
      console.log(`${done.size}  ${name}  ${text}`);
      return;
    } catch (err) {
      const msg = String(err);
      // The day's quota is gone (free tier): nothing more today.
      if (/429/.test(msg) && /per ?day/i.test(msg)) {
        stop = true;
        console.log('Daily voice quota used up: run again tomorrow, or turn on billing.');
        return;
      }
      console.warn(`retry ${name}: ${msg.slice(0, 120)}`);
      await new Promise((r) => setTimeout(r, 20_000 * (attempt + 1)));
    }
  }
}

// A few at a time (a paid key allows many a minute; each line takes 5-10 s to make).
async function main() {
  const queue = [...todo];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (queue.length && !stop) {
        const [name, s] = queue.shift()!;
        await record(name, s.text);
      }
    }),
  );
  console.log(`${done.size} of ${new Set(LINES.map(clipName)).size} teacher lines in the teacher's voice`);
}

main();
