// Records the student AI class's fixed lines (src/lib/class-lines.ts) in the Gemini teacher voice
// (src/lib/tts.ts, the home page's voice), into public/voice/gemini/<hash>.m4a, and lists each one
// in src/components/landing/gemini-clips.json so the class plays it instead of the Piper "joe" clip.
// Lines already recorded are skipped, so it can be stopped and run again:
//   npx tsx --env-file=.env.local scripts/gemini-class-voices.ts
// Needs GEMINI_API_KEY with billing on (the free tier allows about 10 lines a day: it stops when the
// day's quota is gone) and macOS's afconvert (WAV -> AAC).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { clipName } from '../src/components/landing/lessons';
import { CLASS_LINES } from '../src/lib/class-lines';
import { speak } from '../src/lib/tts';

const key = process.env.GEMINI_API_KEY;
if (!key) throw new Error('Set GEMINI_API_KEY (e.g. --env-file=.env.local)');
const LIST = 'src/components/landing/gemini-clips.json';
const tmp = mkdtempSync(join(tmpdir(), 'almaed-gemini-'));
mkdirSync('public/voice/gemini', { recursive: true });

const done = new Set<string>(JSON.parse(readFileSync(LIST, 'utf8')));
const todo = [...new Map(CLASS_LINES.map((s) => [clipName(s), s])).entries()].filter(([name]) => !(done.has(name) && existsSync(`public/voice/gemini/${name}.m4a`)));
console.log(`${todo.length} to record, ${done.size} already`);

const save = () => writeFileSync(LIST, `${JSON.stringify([...done].sort(), null, 2)}\n`);
let stop = false;

async function record(name: string, text: string) {
  for (let attempt = 0; attempt < 5 && !stop; attempt++) {
    try {
      const wav = join(tmp, `${name}.wav`);
      writeFileSync(wav, await speak(text, 'mentor', key!));
      execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '64000', wav, `public/voice/gemini/${name}.m4a`]);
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
  console.log(`${done.size} of ${new Set(CLASS_LINES.map(clipName)).size} class lines in the Gemini voice`);
}

main();
