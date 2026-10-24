// Records every line in the current Gemini voices (src/lib/tts.ts): Almo's home page lines first, in
// his student voice (public/voice/almo, almo-clips.json), then every teacher line, the student AI
// class's (src/lib/class-lines.ts) and the home page's, in the teacher's voice (public/voice/teacher,
// teacher-clips.json). A listed line plays instead of the older recording (Piper "joe", or the home
// page's first Gemini voices). Lines already recorded are skipped, so it can be stopped and run again:
//   npx tsx --env-file=.env.local scripts/teacher-voices.ts
// After changing a voice, empty its list (teacher-clips.json or almo-clips.json), then rerun.
// ONLY=class records just the student AI class's lines (what the GitHub Actions job does,
// .github/workflows/teacher-voice.yml).
// Needs GEMINI_API_KEY with billing on (the free tier allows about 10 lines a day: it stops when the
// day's quota is gone) and macOS's afconvert, or ffmpeg elsewhere (WAV -> AAC).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CLASS_PRAISE, DOUBT_CLASS, DOUBT_SORRY, LESSONS, OPENERS, PRAISE, STILL_THINKING, THINKING, clipName, type Step } from '../src/components/landing/lessons';
import { CLASS_LINES } from '../src/lib/class-lines';
import { speak } from '../src/lib/tts';

const key = process.env.GEMINI_API_KEY;
if (!key) throw new Error('Set GEMINI_API_KEY (e.g. --env-file=.env.local)');
const tmp = mkdtempSync(join(tmpdir(), 'almaed-gemini-'));
const GROUPS = { student: 'almo', mentor: 'teacher' } as const;
const list = (who: Step['who']) => `src/components/landing/${GROUPS[who]}-clips.json`;
const done = { mentor: new Set<string>(JSON.parse(readFileSync(list('mentor'), 'utf8'))), student: new Set<string>(JSON.parse(readFileSync(list('student'), 'utf8'))) };
for (const folder of Object.values(GROUPS)) mkdirSync(`public/voice/${folder}`, { recursive: true });
const mentor = (text: string): Step => ({ who: 'mentor', text });
const HOME_LINES = [
  ...LESSONS.flatMap((l) => l.steps.flatMap((s) => [s, ...(s.quiz ? [mentor(s.quiz.hint)] : [])])),
  ...PRAISE.map(mentor),
  ...DOUBT_CLASS.steps,
].filter((s) => s.who === 'mentor');
const ALMO_LINES = LESSONS.flatMap((l) => l.steps).filter((s) => s.who === 'student');
// The AI class lines heard most come first (each doubt's opener, the thinking and praise lines), so on
// the free key's ~10 lines a day they are the first to sound right.
const OFTEN = [...OPENERS, THINKING, STILL_THINKING, ...CLASS_PRAISE, ...Object.values(DOUBT_SORRY)].map(mentor);
const LINES = process.env.ONLY === 'class' ? [...OFTEN, ...CLASS_LINES] : [...ALMO_LINES, ...OFTEN, ...CLASS_LINES, ...HOME_LINES];
const path = (s: Step) => `public/voice/${GROUPS[s.who]}/${clipName(s)}.m4a`;
const todo = [...new Map(LINES.map((s) => [clipName(s), s])).values()].filter((s) => !(done[s.who].has(clipName(s)) && existsSync(path(s))));
console.log(`${todo.length} to record`);

const save = (who: Step['who']) => writeFileSync(list(who), `${JSON.stringify([...done[who]].sort(), null, 2)}\n`);
let stop = false;

async function record(s: Step) {
  const name = clipName(s);
  for (let attempt = 0; attempt < 5 && !stop; attempt++) {
    try {
      const wav = join(tmp, `${name}.wav`);
      writeFileSync(wav, await speak(s.text, s.who, key!));
      if (process.platform === 'darwin') execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '64000', wav, path(s)]);
      else execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-c:a', 'aac', '-b:a', '64k', path(s)]);
      done[s.who].add(name);
      save(s.who);
      console.log(`${s.who} ${name}  ${s.text}`);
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
        await record(queue.shift()!);
      }
    }),
  );
  const count = (who: Step['who']) => `${done[who].size} of ${new Set(LINES.filter((s) => s.who === who).map(clipName)).size}`;
  console.log(`Almo: ${count('student')} lines; teacher: ${count('mentor')} lines in the current voices`);
}

main();
